import type { GenerateContentResponse, ThinkingLevel } from '@google/genai'
import { z } from 'zod'
import { db, sanitize, type Usage } from '../db'
import { get, set, storeKey, key, pref, restrict } from '../store'
import {
  connected,
  paid,
  model,
  resolveThinkingLevel,
  routeModel,
  labModels,
  thinking,
  transition,
} from './models'
import { Failure, classify } from './errors'
import { system, modes } from './skills'
import { type Meta } from '../schemas'
export const billing = 'https://ai.google.dev/gemini-api/docs/billing'
async function client(apiKey: string) {
  const { GoogleGenAI } = await import('@google/genai')
  return new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta', retryOptions: { attempts: 1 } },
  })
}
function failure(error: unknown, secret: string) {
  if (error instanceof Failure) return error
  const code = classify(error)
  const detail = sanitize(error instanceof Error ? error.message : '', secret).slice(0, 1200)
  const wait = detail.match(/retry(?:Delay| in)\D*(\d+(?:\.\d+)?)s/i)
  if (code === 'INVALID_KEY') {
    controllers.forEach((c) => c.abort())
    storeKey('', false)
    set({
      tier: transition('reject'),
      models: {},
      drawer: 'key',
      notice: 'Google rejected this key.',
    })
    restrict()
  }
  if (code === 'PAID_TIER_REQUIRED') {
    set({
      tier: transition('deny'),
      notice: 'Zero free quota on this engine. Paid engines have been locked.',
    })
    restrict()
  }
  if (code === 'UNSUPPORTED_THINKING_LEVEL') pref({ thinking: 'Standard' })
  return new Failure(
    code,
    detail,
    code === 'RATE_LIMITED_RPM' ? Math.ceil(Number(wait?.[1] || 60)) : 0
  )
}
async function log(row: Usage) {
  const rate = get().p.rates[row.modelId]
  if (
    rate?.[0] != null &&
    rate[1] != null &&
    row.promptTokenCount != null &&
    row.candidatesTokenCount != null &&
    !(row.modelId === 'gemini-3.1-pro-preview' && row.promptTokenCount > 200000)
  )
    row.cost =
      (row.promptTokenCount * rate[0] +
        (row.candidatesTokenCount + (row.thoughtsTokenCount ?? 0)) * rate[1]) /
      1e6
  await db.usage.add(row).catch(() => set({ notice: 'Could not save usage to this browser.' }))
}
const controllers = new Set<AbortController>()
let validation: AbortController | undefined
export function wipe() {
  validation?.abort()
  controllers.forEach((c) => c.abort())
  set({ tier: transition('clear'), models: {}, notice: '' })
  storeKey('', false)
  restrict()
}
export async function validate(value: string, remember: boolean) {
  if (!value.trim()) {
    set({ notice: 'Add a key to start the engine.' })
    return
  }
  validation?.abort()
  const check = (validation = new AbortController())
  const start = Date.now(),
    secret = value.trim()
  const previous = get().tier
  set({ tier: transition('validate'), notice: '' })
  let status = 'OK'
  try {
    const sdk = await client(secret)
    const pager = await sdk.models.list({ config: { abortSignal: check.signal, pageSize: 100 } })
    const models: ReturnType<typeof get>['models'] = {}
    for await (const item of pager)
      if (
        item.name &&
        (!item.supportedActions || item.supportedActions.includes('generateContent'))
      )
        models[item.name.replace(/^models\//, '')] = {
          input: item.inputTokenLimit,
          output: item.outputTokenLimit,
        }
    check.signal.throwIfAborted()
    controllers.forEach((c) => c.abort())
    const same = key() === secret
    storeKey(secret, remember)
    set({
      tier: same && paid(previous) ? previous : transition('ok'),
      models,
      drawer: get().drawer === 'key' ? '' : get().drawer,
    })
    restrict()
  } catch (e) {
    status = classify(e)
    if (check.signal.aborted) return
    const err = failure(e, secret)
    if (err.code !== 'INVALID_KEY')
      set({ tier: key() && connected(previous) ? previous : 'unconfigured' })
    set({ notice: err.message })
  } finally {
    await log({
      timestamp: start,
      modelId: 'models.list',
      taskType: 'validation',
      latencyMs: Date.now() - start,
      thinkingLevel: '—',
      status,
    })
  }
}
type Progress = (stage: string) => void
export function thinkingConfig(modelId: string) {
  const { p, adaptive } = get()
  const { level } = resolveThinkingLevel(modelId, p.thinking, adaptive)
  return { thinkingLevel: level.toUpperCase() as ThinkingLevel, includeThoughts: p.thoughts }
}
async function call(
  id: string,
  task: string,
  contents: string,
  instruction: string,
  ctrl: AbortController,
  progress: Progress,
  probe = false
) {
  const { p, tier, models } = get(),
    secret = key()
  if (!secret || !connected(tier)) throw new Failure('LOCKED')
  const configThinking = probe
    ? { thinkingLevel: 'LOW' as ThinkingLevel, includeThoughts: false }
    : thinkingConfig(id)
  const nativeThinking = task.startsWith('lab design') && !/^gemini-(?:[34][.-]|helium)/.test(id)
  const level = nativeThinking ? 'default' : configThinking.thinkingLevel.toLowerCase()
  const row: Usage = {
    modelId: id,
    thinkingLevel: level,
    taskType: task,
    timestamp: Date.now(),
    latencyMs: 0,
    status: 'OK',
  }
  let raw = '',
    thoughts = ''
  function collect(response: GenerateContentResponse) {
    const u = response.usageMetadata
    if (u)
      for (const k of [
        'promptTokenCount',
        'candidatesTokenCount',
        'thoughtsTokenCount',
        'totalTokenCount',
      ] as const)
        if (u[k] != null) row[k] = u[k]
    const candidate = response.candidates?.[0]
    if (probe) return
    if (
      response.promptFeedback?.blockReason ||
      ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'RECITATION', 'SPII'].includes(
        candidate?.finishReason ?? ''
      )
    )
      throw new Failure('SAFETY_BLOCKED')
    if (candidate?.finishReason === 'MAX_TOKENS') throw new Failure('MAX_TOKENS_TRUNCATED')
    for (const part of candidate?.content?.parts ?? []) {
      if (part.thought) {
        if (p.thoughts) thoughts += part.text ?? ''
      } else raw += part.text ?? ''
    }
    progress(raw ? 'STREAMING · ' + raw.length + ' CHARS' : 'THINKING')
  }
  controllers.add(ctrl)
  try {
    const sdk = await client(secret)
    ctrl.signal.throwIfAborted()
    const config = {
      abortSignal: ctrl.signal,
      // Older Flash endpoints do not accept thinkingLevel. Let the
      // service use its native settings for unprofiled Lab models.
      ...(nativeThinking ? {} : { thinkingConfig: configThinking }),
      maxOutputTokens: probe ? 1 : Math.min(models[id]?.output ?? 16384, 16384),
    }
    progress('THINKING')
    if (probe) collect(await sdk.models.generateContent({ model: id, contents, config }))
    else {
      const stream = await sdk.models.generateContentStream({
        model: id,
        contents,
        config: { ...config, responseMimeType: 'application/json', systemInstruction: instruction },
      })
      for await (const response of stream) {
        ctrl.signal.throwIfAborted()
        collect(response)
      }
    }
    ctrl.signal.throwIfAborted()
  } catch (e) {
    const err = ctrl.signal.aborted ? new Failure('ABORTED') : failure(e, secret)
    row.status = err.code
    throw err
  } finally {
    controllers.delete(ctrl)
    row.latencyMs = Date.now() - row.timestamp
    await log(row)
  }
  const meta: Meta = {
    modelId: id,
    resolvedThinkingLevel: level,
    requestedThinkingMode: p.thinking,
    learningMode: p.learning,
    createdAt: row.timestamp,
    promptTokens: row.promptTokenCount,
    outputTokens: row.candidatesTokenCount,
    thoughtsTokenCount: row.thoughtsTokenCount,
    total: row.totalTokenCount,
    latencyMs: row.latencyMs,
    thoughts: thoughts ? sanitize(thoughts, secret) : undefined,
  }
  return { raw: sanitize(raw, secret), meta }
}
export async function probe(ctrl: AbortController, progress: Progress) {
  await call('gemini-4-neon', 'billing probe', 'Return 1', '', ctrl, progress, true)
  ctrl.signal.throwIfAborted()
  set({ tier: transition('verify'), notice: 'Paid access verified.' })
}
export async function structured<T>(
  schema: z.ZodType<T>,
  run: (repair: string) => Promise<{ raw: string; meta: Meta }>,
  progress: Progress
) {
  let repair = ''
  for (let i = 0; i < 2; i++) {
    const { raw, meta } = await run(repair)
    progress('VALIDATING')
    try {
      return { data: schema.parse(JSON.parse(raw)), meta }
    } catch (e) {
      const detail = (e instanceof Error ? e.message : 'Malformed JSON').slice(0, 1000)
      if (i) throw new Failure('INVALID_OUTPUT', detail + '\n' + raw.slice(0, 3500))
      repair =
        '\nRepair the previous response. Correct these errors: ' +
        detail +
        '\n' +
        raw.slice(0, 60000)
      progress('REPAIRING')
    }
  }
  throw new Failure('INVALID_OUTPUT')
}
export async function generate<T>(
  task: string,
  schema: z.ZodType<T>,
  prompt: string,
  ctrl: AbortController,
  progress: Progress,
  labModel?: string
) {
  const { p, tier, adaptive, models } = get()
  const choice = model(routeModel(p.symbol, task, p.thinking, p.auto, tier))
  const id = labModel || choice.modelId || p.custom
  if (
    labModel
      ? task !== 'lab design' || !labModels(models, tier).includes(labModel)
      : (choice.tier === 'paid' && !paid(tier)) || !/^gemini-[a-zA-Z0-9._-]+$/.test(id)
  )
    throw new Failure('LOCKED')
  const mode = modes.find((m) => m.name === p.learning)
  const teaching = ['lesson', 'tutor', 'adapt'].includes(task)
  const instruction = [
    system,
    labModel
      ? 'Prioritize a working, mathematically coherent scene, with strict adherence to the lab format.'
      : thinking[p.thinking][1],
    p.thinking === 'Adaptive' ? 'Current depth ' + adaptive : '',
    labModel ||
    task === 'rabbit hole discovery' ||
    task === 'cross-question' ||
    task === 'discovery'
      ? ''
      : teaching
        ? [mode?.description, mode?.progression].join(' ')
        : mode?.overlay,
    p.clean ? 'Keep language classroom appropriate.' : '',
    'JSON Schema: ' + JSON.stringify(z.toJSONSchema(schema, teaching ? { reused: 'ref' } : {})),
  ].join('\n')
  return structured(
    schema,
    async (repair) => {
      ctrl.signal.throwIfAborted()
      const response = await call(
        id,
        task + (repair ? ' repair' : ''),
        prompt + repair,
        instruction,
        ctrl,
        progress
      )
      ctrl.signal.throwIfAborted()
      return response
    },
    progress
  )
}
