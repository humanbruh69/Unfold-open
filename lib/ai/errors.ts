export const messages = {
  ENGINE_OVERHEATED: 'Our engines are frying. Try again later.',
  INVALID_KEY: 'Google rejected this key. Replace it to reconnect.',
  PAID_TIER_REQUIRED:
    'This engine has zero free quota. Use a free engine or enable billing in AI Studio.',
  RATE_LIMITED_RPM:
    'Easy on the throttle. Google’s minute limit was reached. Wait or switch to Flash-Lite.',
  QUOTA_EXHAUSTED_RPD: 'Out of fuel for today. Try another engine or return after the reset.',
  UNSUPPORTED_THINKING_LEVEL: 'Google rejected the thinking level. Try Standard or switch engines.',
  MODEL_UNAVAILABLE: 'Engine unavailable. Refresh engines in Settings or switch engines.',
  SAFETY_BLOCKED: 'Google blocked this response. Reframe the request.',
  MAX_TOKENS_TRUNCATED:
    'The answer reached the token cap. Reduce thinking depth or shorten the request.',
  NETWORK_OFFLINE: 'The engine lost its connection to Gemini. Check your connection and try again.',
  ABORTED: 'Engine stopped. Saved work is intact.',
  INVALID_OUTPUT: 'The engine misfired. The response failed validation twice.',
  BAD_REQUEST: 'Google declined the request. Check engine compatibility and input length.',
  STORAGE: 'Browser storage failed. Check available space and permissions.',
  LOCKED: 'Add a key to start the engine.',
}
export type Code = keyof typeof messages
export class Failure extends Error {
  constructor(
    public code: Code,
    public detail = '',
    public delay = 0
  ) {
    super(messages[code])
  }
}
export function classify(error: unknown): Code {
  if (error instanceof Failure) return error.code
  const e = error as { status?: number; message?: string; name?: string }
  if (Number(e?.status) === 503 || Number((e as { code?: number })?.code) === 503)
    return 'ENGINE_OVERHEATED'
  const s = (e?.message || '') + ' ' + JSON.stringify(e)
  if (e?.name === 'AbortError' || /aborted/i.test(s)) return 'ABORTED'
  if (/SAFETY|PROHIBITED_CONTENT|BLOCKLIST/.test(s)) return 'SAFETY_BLOCKED'
  if (/MAX_TOKENS/.test(s)) return 'MAX_TOKENS_TRUNCATED'
  const status = e?.status || Number(s.match(/\b(400|401|403|404|429|503)\b/)?.[0])
  if (Number(status) === 503 || /"status"\s*:\s*"UNAVAILABLE"/.test(s)) return 'ENGINE_OVERHEATED'
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid/i.test(s))
    return 'INVALID_KEY'
  if (status === 429) {
    if (/(?:limit|quotaValue)\W+0\b/i.test(s) && !/paid.?tier/i.test(s)) return 'PAID_TIER_REQUIRED'
    return /per.?day|daily|RPD/i.test(s) ? 'QUOTA_EXHAUSTED_RPD' : 'RATE_LIMITED_RPM'
  }
  if (status === 404) return 'MODEL_UNAVAILABLE'
  if (status === 400) return /think/i.test(s) ? 'UNSUPPORTED_THINKING_LEVEL' : 'BAD_REQUEST'
  if (/QuotaExceededError|DatabaseClosedError|OpenFailedError/.test(s)) return 'STORAGE'
  return 'NETWORK_OFFLINE'
}
