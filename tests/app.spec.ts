import { test, expect, type Page } from '@playwright/test'
import { measured, readings, generatedLab, revisedLab, visualLesson, sample, steps } from './data'
async function setup(page: Page, fromHome = false) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  let probes = 0,
    examined = 0
  await page.context().route('https://generativelanguage.googleapis.com/**', async (route) => {
    const req = route.request(),
      url = req.url()
    expect(url).not.toContain('test-key')
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
    }
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (req.method() === 'GET')
      return route.fulfill({
        headers,
        json: {
          models: [
            {
              name: 'models/gemini-helium',
              inputTokenLimit: 100000,
              outputTokenLimit: 16000,
              supportedGenerationMethods: ['generateContent'],
            },
          ],
        },
      })
    const usageMetadata = {
      promptTokenCount: 50,
      candidatesTokenCount: 100,
      thoughtsTokenCount: 10,
      totalTokenCount: 160,
    }
    if (url.includes(':generateContent')) {
      probes++
      if (probes === 1)
        return route.fulfill({
          headers,
          status: 429,
          json: {
            error: { code: 429, message: 'free_tier limit: 0', status: 'RESOURCE_EXHAUSTED' },
          },
        })
      return route.fulfill({ headers, json: { candidates: [], usageMetadata } })
    }
    const body = req.postData() || ''
    if (body.includes('test engine outage')) {
      await new Promise((resolve) => setTimeout(resolve, 4000))
      return route.fulfill({
        headers,
        status: 503,
        json: {
          error: {
            code: 503,
            status: 'UNAVAILABLE',
            message: 'Service is temporarily unavailable.',
          },
        },
      })
    }
    const data =
      (body.includes('draw a connected network') && body.includes('one new block')
        ? visualLesson.blocks[1]
        : oralFixture(body, () => examined++)) ??
      (body.includes('Continue the completed lesson')
        ? {
            title: 'Adding pairs',
            blocks: [
              { type: 'explanation', text: 'Two pairs make four.' },
              { type: 'explanation', text: 'Even sums stay even.' },
              { type: 'flashcard', text: 'Is six even?', answer: 'Yes.' },
            ],
          }
        : body.includes('Find three unexpected connections')
          ? {
              items: [
                {
                  subject: 'Music',
                  question: 'How can a rhythm alternate between odd and even beats?',
                  why: 'A pulse can group beats in pairs.',
                },
                {
                  subject: 'Physics',
                  question: 'How does parity relate to mirrors?',
                  why: 'Reflection flips a spatial coordinate.',
                },
                {
                  subject: 'Computing',
                  question: 'How does a parity bit work?',
                  why: 'One extra bit records whether a count is even.',
                },
              ],
            }
          : body.includes('How does a parity bit work?')
            ? {
                ...sample,
                title: 'Counting bits',
                subject: 'Computing',
                concepts: [{ name: 'Bit', definition: 'Binary digit' }],
              }
            : body.includes('motion data in a table') && !body.includes('explain in prose')
              ? readings
              : body.includes('triangle with its diagram')
                ? {
                    ...sample,
                    title: 'Missing side',
                    description: 'Using the Pythagorean theorem.',
                    blocks: [measured, ...sample.blocks],
                  }
                : body.includes('UNFOLD lab renderer')
                  ? body.includes('make it helical')
                    ? revisedLab
                    : generatedLab
                  : body.includes('Explore the tangent')
                    ? steps
                    : body.includes('slopes exercise')
                      ? visualLesson
                      : body.includes('curiosity-provoking')
                        ? {
                            items: Array.from({ length: 6 }, (_, i) => ({
                              title: (body.includes('Curiosity 0') ? 'Fresh ' : 'Curiosity ') + i,
                              depth: 'Quick',
                              subject: [
                                'Quantum mechanics',
                                'Machine learning',
                                'Botany',
                                'Astrophysics',
                                'Cooking',
                                'Zoology',
                              ][i],
                              difficulty: 'Easy',
                            })),
                          }
                        : body.includes('one new block')
                          ? { type: 'explanation', text: 'Answered by tutor.' }
                          : sample)
    const text = JSON.stringify(
      body.includes('Build an interactive lesson on') && data && 'blocks' in data && data.blocks
        ? {
            ...data,
            blocks: data.blocks.filter((b) => b.type !== 'flashcard'),
            application: {
              text: 'Can 14 socks make pairs with none left over? Explain why.',
              hints: ['Count how many socks are needed for each pair.'],
              answer: 'Seven pairs use all 14 socks because 7 × 2 = 14.',
              rubric: ['Give the number of pairs.', 'Explain why the remainder is zero.'],
            },
          }
        : data
    )
    const chunks = [
      {
        candidates: [
          {
            content: {
              role: 'model',
              parts: [{ thought: true, text: 'Brief summary.' }, { text: text.slice(0, 12) }],
            },
          },
        ],
      },
      {
        candidates: [
          { content: { role: 'model', parts: [{ text: text.slice(12) }] }, finishReason: 'STOP' },
        ],
        usageMetadata,
      },
    ]
    return route.fulfill({
      headers,
      contentType: 'text/event-stream',
      body: chunks.map((c) => 'data: ' + JSON.stringify(c) + '\n\n').join(''),
    })
  })
  await page.goto(fromHome ? '/' : '/learn')
  if (fromHome) {
    await expect(page.getByLabel('Gemini API key')).toHaveCount(0)
    await page.getByRole('link', { name: 'Start learning' }).click()
    await page.waitForURL('**/app')
    await expect(page.locator('main form, main .sources')).toHaveCount(0)
    await page.getByRole('link', { name: 'What are we learning today?' }).click()
    await page.waitForURL('**/learn')
    await page.getByLabel('Topic', { exact: true }).fill('Numbers and parity')
  }
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'Paper')
  await page.locator('.learnComposer').getByRole('button', { name: 'Add engine' }).click()
  await page.getByLabel('Gemini API key').fill('test-key')
  await page.getByText('Start engine', { exact: true }).click()
  await expect(page.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  return errors
}
test('key → lesson → tutor → discovery → atlas → recall → telemetry → keyless library', async ({
  page,
}) => {
  const errors = await setup(page)
  await page.goto('/settings')
  await page.getByLabel('Show thought summaries').check()
  await page.goto('/discover')
  await page.getByText('Why do objects fall', { exact: false }).click()
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue(/Why do objects fall/)
  await page.getByRole('button', { name: 'Generate lesson' }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  await page.screenshot({ path: 'scratch/reader.png' })
  await expect(page.getByText('Four is divisible by two.')).toHaveCount(0)
  await page.getByRole('button', { name: 'B · Four' }).click()
  await expect(page.getByText('Correct · Four')).toBeVisible()
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('My notes')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByLabel('Your question').fill('Explain this')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.locator('.response').getByText('Answered by tutor.')).toBeVisible()
  await expect(page.getByText('Thought summary').first()).toBeVisible()
  await page.goto('/discover')
  await expect(page.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  await page.getByRole('switch', { name: 'Dynamic discovery' }).click()
  await page.getByText('Generate questions', { exact: false }).click()
  await expect(page.getByText('Curiosity 5')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Curiosity 5')).toBeVisible()
  await page.goto('/atlas')
  await page.locator('.react-flow__node').first().waitFor()
  await page.screenshot({ path: 'scratch/atlas.png' })
  await page.getByText('List view').click()
  await expect(page.getByRole('button', { name: /Parity ·/ })).toBeVisible()
  await page.goto('/recall')
  // Cards scheduled in the same millisecond can appear in either order.
  await expect(page.getByText(/2 due/)).toBeVisible()
  const answer = page.getByRole('button', { name: 'B · Four' })
  if (await answer.isVisible()) await answer.click()
  else {
    await expect(page.getByRole('heading', { name: /Can 14 socks/ })).toBeVisible()
    await page.getByRole('button', { name: 'Reveal solution' }).click()
    await page.getByRole('button', { name: 'I got it' }).click()
  }
  await page.getByText('Schedule next review').click()
  await expect(page.getByText(/1 due/)).toBeVisible()
  await page.goto('/observatory')
  await expect(page.getByRole('heading', { name: '480' })).toBeVisible()
  await page.screenshot({ path: 'scratch/analytics.png' })
  await page.goto('/library')
  await expect(page.getByText('Numbers in pairs')).toBeVisible()
  await expect(page.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Backups' }).click()
  await page.getByText('Export JSON').click()
  await page.keyboard.press('Escape')
  const stream = await (await file).createReadStream()
  let content = ''
  for await (const chunk of stream) content += chunk
  expect(content).not.toContain('test-key')
  expect(JSON.parse(content).lessons[0].notes).toBe('My notes')
  await page.locator('.badge').click()
  await page.getByRole('button', { name: 'Manage key' }).click()
  await page.getByText('Wipe key').click()
  await page.keyboard.press('Escape')
  await page.goto('/library')
  await page.getByRole('link', { name: /Numbers in pairs/ }).click()
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Notes', exact: true })).toHaveValue('My notes')
  expect(errors).toEqual([])
})
test('paid probe denial and opt-in verification', async ({ page }) => {
  await setup(page)
  await page.locator('.badge').click()
  await page.getByRole('button', { name: 'Neon paid' }).click()
  await page.getByText('Verify Paid Access').click()
  await expect(page.getByRole('alert')).toContainText('zero free quota')
  await page.getByText('Verify Paid Access').click()
  await expect(page.getByRole('heading', { name: 'Paid engines unlocked' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.badge')).toHaveAccessibleName(/Gemini paid/i)
  await page.locator('.badge').click()
  await page.getByRole('button', { name: 'Neon paid' }).click()
  await expect(page.locator('.engineSummary')).toContainText('Neon')
})
for (const width of [320, 375, 768, 1440])
  test('responsive ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const path of [
      '/',
      '/app',
      '/passport',
      '/sources',
      '/cross',
      '/lab',
      '/lab/tools',
      '/learn',
      '/settings',
      '/lab/geometry',
      '/lab/free-fall',
      '/lab/wave',
      '/lab/curves',
      '/lab/3d',
      '/discover',
      '/observatory',
      '/library',
      '/recall',
      '/atlas',
    ]) {
      await page.goto(path)
      await page.locator('main h1').waitFor()
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'Paper')
      if (path === '/') await page.waitForSelector('.painted')
      if (path === '/' || path === '/app')
        await page.screenshot({
          path: 'scratch/' + (path === '/app' ? 'desk' : '') + width + '.png',
          fullPage: true,
          animations: 'disabled',
        })
      if (path.startsWith('/lab/') && path !== '/lab/tools')
        await page.getByText('Reset', { exact: true }).click()
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .map((el) => el.tagName + '.' + el.className)
          .slice(0, 4)
      )
      expect
        .soft(await page.evaluate(() => document.body.scrollWidth), path + ' ' + overflow)
        .toBeLessThanOrEqual(width)
    }
  })
test('theme persists and labs work offline from Gemini', async ({ page }) => {
  await page.goto('/settings')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'Paper')
  await page.getByRole('button', { name: 'Blueprint' }).click()
  await page.goto('/lab/free-fall')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'Blueprint')
  await page.getByLabel('height', { exact: true }).press('Home')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.readout')).toContainText('= 0 m ')
  await page.getByText('Ask Gemini about this state').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.goto('/lab/geometry')
  await page.getByLabel('ax', { exact: true }).press('Home')
  await page.getByLabel('bx', { exact: true }).press('Home')
  await expect(page.locator('.readout')).toContainText('Slope undefined')
  await page.goto('/lab/wave')
  await page.getByLabel('frequency', { exact: true }).press('End')
  await expect(page.locator('.readout')).toContainText('20 m/s')
})
test('interactive visual lesson, saved predictions, sequence and atlas path', async ({ page }) => {
  const errors = await setup(page)
  await page.getByText('Lesson options', { exact: true }).click()
  await expect(page.getByLabel('Learning mode').locator('option')).toHaveCount(4)
  await expect(page.getByText(/Start with the basic facts/)).toBeVisible()
  await page.getByLabel('Learning mode').selectOption('Visual')
  await page.getByLabel('Topic', { exact: true }).fill('slopes exercise')
  await page.getByText('Generate lesson').click()
  await expect(page.getByText('Where will y land?')).toBeVisible()
  await expect(page.getByText('The output doubles', { exact: false })).toHaveCount(0)
  await page.getByText('Higher', { exact: true }).click()
  await expect(page.getByText('The output doubles', { exact: false })).toBeVisible()
  await page.reload()
  await expect(page.getByText('The output doubles', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Bookmark step' }).click()
  await expect(page.locator('.lessonRail button').first()).toHaveAttribute('data-saved', 'true')
  await page.locator('.lessonRail button').nth(1).click()
  await expect(page.locator('.lessonRail [aria-current]')).toHaveAttribute('aria-label', /step 2/)
  await page.locator('.lessonRail button').first().click()
  await expect(page.getByRole('button', { name: 'Bookmark step' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await page.getByText('Focus mode', { exact: true }).click()
  await expect(page.locator('header')).toBeHidden()
  await page.screenshot({ path: 'scratch/focus.png', fullPage: true, animations: 'disabled' })
  await page.getByText('Exit focus').click()
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByLabel('Your question').fill('What if I Explore the tangent?')
  await page.getByRole('button', { name: 'Send question', exact: true }).click()
  await expect(page.locator('.response').getByText('Find the starting slope.')).toBeVisible()
  await page.getByText('Continue →').click()
  await page.getByLabel('Next frame').click()
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.locator('.figureStage')).toBeVisible()
  const icon = await page.getByRole('button', { name: 'Reset layout' }).locator('svg').boundingBox()
  expect(icon!.width).toBeLessThan(25)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
  await page.screenshot({
    path: 'scratch/diagram-mobile.png',
    fullPage: true,
    animations: 'disabled',
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByText('determines')).toBeVisible()
  await page.getByRole('button', { name: 'Explore Input' }).press('Enter')
  await expect(page.getByText('given', { exact: true })).toBeVisible()
  await page.getByText('Continue →').click()
  await page.getByLabel('Next frame').click()
  await expect(page.getByText('Increase the slope.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Increase the slope.')).toBeVisible()
  await page.goto('/atlas')
  await page.getByText('List view').click()
  await page.getByRole('button', { name: /Slope ·/ }).click()
  await page.getByRole('button', { name: 'Isolate neighbors' }).click()
  await page.getByLabel('Trace path to…').selectOption('Integers')
  await expect(page.locator('.pathTrail li')).toHaveCount(3)
  expect(errors).toEqual([])
})
test('brain explorer, keyboard palette and curve lab without key', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('.painted')
  await page.getByRole('button', { name: 'Frontal lobe' }).click()
  await page.getByRole('dialog').getByText('Cerebellum', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cerebellum' })).toBeVisible()
  await page.screenshot({ path: 'scratch/brain-open.png' })
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Open app', exact: true }).click()
  await page.waitForURL('**/app')
  await expect(page.locator('.deskTitle .mono')).toBeVisible()
  await page.keyboard.press('Control+k')
  await page.getByLabel('Search commands').fill('Curve lab')
  await page.keyboard.press('Enter')
  await page.waitForURL('**/lab/curves')
  await page.getByLabel('Function').selectOption('Quadratic')
  await page.getByText('Pin baseline').click()
  await page.getByLabel('Scale', { exact: true }).press('ArrowRight')
  await expect(page.locator('.curveHead')).toContainText('2.1')
  await page.getByRole('slider', { name: 'Scrub a' }).press('ArrowRight')
  await expect(page.getByLabel('Scale', { exact: true })).toHaveValue('2.2')
  const bounds = await page.getByRole('slider', { name: 'Scrub c' }).boundingBox()
  if (!bounds) throw Error('Missing coefficient')
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width / 2 + 45, bounds.y + bounds.height / 2)
  await page.mouse.up()
  await expect(page.getByLabel('Vertical shift', { exact: true })).toHaveValue('1')
  await page.locator('.plot').click({ position: { x: 100, y: 100 } })
  await expect(page.getByLabel('Probe', { exact: true })).not.toHaveValue('1.5')
  await page.getByLabel('Probe', { exact: true }).press('ArrowRight')
  await page.getByLabel('Function').selectOption('Sine')
  await page.screenshot({ path: 'scratch/curve.png', fullPage: true, animations: 'disabled' })
  await page.getByText('Reset', { exact: true }).click()
  await expect(page.getByLabel('Probe', { exact: true })).toHaveValue('1.5')
})

test('homepage to workspace, saved progress, reviews and navigation', async ({ page }) => {
  const errors = await setup(page, true)
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('Numbers and parity')
  await page.getByRole('button', { name: 'Generate lesson' }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  await page.getByRole('button', { name: 'B · Four' }).click()
  await page.getByText('Continue →').click()
  await page.getByRole('link', { name: 'Workspace', exact: true }).click()
  await expect(page.getByText('Continue learning')).toHaveCount(0)
  await expect(page.locator('.dueStrip')).toContainText('2 cards due')
  await page.getByRole('button', { name: 'Hide sidebar' }).click()
  await expect(page.locator('.sidebar')).toBeHidden()
  await page.getByRole('button', { name: 'Show sidebar' }).click()
  await page.getByRole('link', { name: 'What are we learning today?' }).click()
  await expect(page.getByText('Continue learning')).toBeVisible()
  await expect(page.getByText(/Step 2 of/)).toBeVisible()
  await page.getByRole('link', { name: /Numbers in pairs/ }).click()
  await expect(page.getByText(/Step 2 \//)).toBeVisible()
  await page.setViewportSize({ width: 375, height: 800 })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Workspace', exact: true }).click()
  await page.locator('.dueStrip').click()
  await expect(page.getByRole('heading', { name: 'Recall.' })).toBeVisible()
  expect(errors).toEqual([])
})

test('carbon viewer selection, rotation, zoom and mobile lab navigation', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/lab')
  await page.getByText('Pre-made previews').click()
  await page.locator('.carbonFeature').click()
  await page.waitForURL('**/lab/3d')
  const scene = page.locator('.instrument canvas')
  await expect(scene).toBeVisible()
  await expect(page.locator('.atomReadout')).toContainText('3 bonded neighbors')
  await page.screenshot({ path: 'scratch/carbon.png', animations: 'disabled', fullPage: true })
  const pixels = () => scene.evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  await page.waitForFunction(() => document.querySelector('canvas')!.width > 300)
  const initial = await pixels()
  await scene.press('ArrowRight')
  await expect.poll(async () => (await pixels()) !== initial).toBe(true)
  await scene.press('+')
  await expect(page.getByRole('slider', { name: 'Zoom' })).toHaveValue('105')
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect.poll(async () => (await pixels()) === initial).toBe(true)
  const atom = await page.locator('.atomReadout output').innerText()
  await page.getByRole('button', { name: 'Next atom' }).click()
  await expect(page.locator('.atomReadout output')).not.toHaveText(atom, { useInnerText: true })
  const bounds = await scene.boundingBox()
  if (!bounds) throw Error('Missing canvas')
  await scene.click({
    position: {
      x: bounds.width / 2 - 0.08361 * bounds.height * 0.422,
      y: bounds.height / 2 + 0.12902 * bounds.height * 0.422,
    },
  })
  await expect(page.locator('.atomReadout output')).toHaveText(atom, { useInnerText: true })
  await page.getByRole('button', { name: 'Diamond' }).click()
  await expect(page.locator('.atomReadout')).toContainText('4 bonded neighbors')
  await page.getByRole('button', { name: 'Packed spheres' }).click()
  await page.getByRole('button', { name: 'Rotate', exact: true }).click()
  await expect(page.getByText('Pause', { exact: true })).toBeVisible()
  const box = (await scene.boundingBox())!
  await page.mouse.move(box.x + 120, box.y + 160)
  await page.mouse.down()
  await page.mouse.move(box.x + 210, box.y + 188, { steps: 4 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Rotate', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('button', { name: 'Graphite' }).click()
  await expect(page.locator('.atomReadout')).toContainText('3 bonded neighbors')
  await page.screenshot({
    path: 'scratch/carbonMobile.png',
    animations: 'disabled',
    fullPage: true,
  })
  await page.locator('.phoneDock').getByText('Desk').click()
  await page.waitForURL('**/app')
  await expect(page.locator('.phoneDock [aria-current]')).toHaveText('Desk')
  expect(errors).toEqual([])
})

test('build custom lab, adjust, revise, reopen offline and export', async ({ page }) => {
  const errors = await setup(page)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/lab')
  await expect(page.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  await expect(page.locator('.labShelf')).toHaveCount(0)
  await page.screenshot({ path: 'scratch/studio.png', animations: 'disabled' })
  await page
    .getByLabel('What do you want to build?')
    .fill('Let me adjust stiffness on a horizontal spring.')
  await page.getByRole('button', { name: '2D', exact: true }).click()
  await page.getByText('Create lab', { exact: true }).click()
  await expect(page.locator('.liveValues')).toContainText('3.1416')
  await page.getByLabel('Stiffness', { exact: true }).press('End')
  await expect(page.locator('.liveValues')).toContainText('1.5708')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Stiffness', { exact: true })).toHaveValue('16')
  await page.getByLabel('Time', { exact: true }).press('ArrowRight')
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: 'scratch/studioRun.png', animations: 'disabled' })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
  await page.getByLabel('What would you change?').fill('make it helical')
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await page.getByRole('button', { name: 'Create revision' }).click()
  await expect(page.locator('h1')).toContainText('Helical spring')
  const path = page.locator('.labDrawing path').first()
  const before = await path.getAttribute('d')
  await page.locator('.labDrawing').press('ArrowLeft')
  await expect(path).not.toHaveAttribute('d', before!)
  await page.getByText(/Previous version/).click()
  await expect(page.locator('h1')).toContainText('Spring oscillator')
  await page.locator('.badge').click()
  await page.getByRole('button', { name: 'Manage key' }).click()
  await page.getByText('Wipe key').click()
  await page.keyboard.press('Escape')
  await page.goto('/lab')
  await expect(page.locator('.ownLab')).toHaveCount(2)
  await page.getByText('Helical spring').click()
  await expect(page.locator('.labDrawing')).toBeVisible()
  await page.goto('/library')
  const library = page.getByRole('navigation', { name: 'Library sections' })
  await expect(library.getByRole('link', { name: /Labs/ })).toContainText('2')
  await page.getByLabel('Search library').fill('helical')
  await library.getByRole('link', { name: /Labs/ }).click()
  await expect(page.locator('.savedLab')).toHaveCount(1)
  await expect(page.getByLabel('Search library')).toHaveValue('helical')
  await page.locator('.savedLab').click()
  await expect(page.locator('h1')).toContainText('Helical spring')
  await page.goto('/library?tab=labs')
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Backups' }).click()
  await page.getByText('Export JSON').click()
  await page.keyboard.press('Escape')
  const stream = await (await file).createReadStream()
  let content = ''
  for await (const chunk of stream) content += chunk
  expect(content).not.toContain('test-key')
  expect(JSON.parse(content).labs).toHaveLength(2)
  expect(errors).toEqual([])
})
test('homepage previews and a dedicated preview button that preserves a lab draft', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('#labs a[href^="/lab/"]')).toHaveCount(5)
  await page.getByText('Create your own lab').click()
  await page.getByLabel('What do you want to build?').fill('Pendulum draft')
  await page.getByText('Pre-made previews').click()
  await expect(page.locator('main a[href^="/lab/"]')).toHaveCount(5)
  await page.getByText('← Create a lab').click()
  await expect(page.getByLabel('What do you want to build?')).toHaveValue('Pendulum draft')
})

test('customize a preview using the current controls without making a request', async ({
  page,
}) => {
  await page.goto('/lab/wave')
  await page.getByLabel('frequency', { exact: true }).press('End')
  await page.getByText('Customize in Lab').click()
  await expect(page.getByLabel('What do you want to build?')).toHaveValue(/frequency \(5 Hz\)/)
  await expect(
    page.locator('.studioComposer').getByText('Add engine', { exact: true })
  ).toBeVisible()
})

test('selective diagrams, scientific notation and tables on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await setup(page)
  const contracts: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes('streamGenerateContent')) {
      contracts.push(req.postDataJSON().systemInstruction.parts[0].text)
    }
  })
  await page.getByLabel('Topic', { exact: true }).fill('Right triangle with its diagram')
  await page.getByText('Generate lesson').click()
  const drawing = page.getByRole('img', { name: /Right triangle ABC/ })
  await expect(drawing).toBeVisible()
  await expect(drawing.locator('line')).toHaveCount(3)
  await expect(page.locator('.exercise .katex')).toHaveCount(1)
  await expect(page.getByText('5 cm', { exact: true })).toHaveCount(0)
  await page.locator('.reading > article').first().screenshot({ path: 'scratch/mathmobile.png' })
  expect(contracts).toHaveLength(1)
  expect(contracts[0]).toContain('"figure"')
  expect(contracts[0]).not.toContain('"table"')
  await page.getByText('Continue →').click()
  async function ask(text: string) {
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Your question').fill(text)
    await dialog.getByRole('button', { name: 'Send question' }).click()
  }
  await ask('Show motion data in a table')
  await expect(page.getByRole('columnheader', { name: 'Acceleration (m/s²)' })).toBeVisible()
  await expect(page.locator('.response .katex')).toHaveCount(1)
  await expect(page.locator('.response strong').filter({ hasText: 'measurements' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  )
  await page.locator('.response').screenshot({ path: 'scratch/tablemobile.png' })
  expect(contracts[1]).toContain('"table"')
  expect(contracts[1]).not.toContain('"figure"')
  await ask('Please explain in prose')
  await expect(page.locator('.response').getByText('Answered by tutor.')).toBeVisible()
  expect(contracts).toHaveLength(3)
  expect(contracts[2]).not.toMatch(/"(figure|table|curve|diagram)"/)
  await page.reload()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByText('Previous', { exact: true }).click()
  await expect(drawing).toBeVisible()
  expect(errors).toEqual([])
})

test('Discover filters have clear resets and cards keep their lesson settings', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  await page.goto('/discover')
  await page.getByRole('switch', { name: 'Dynamic discovery' }).click()
  await page.getByText('Filters', { exact: true }).click()
  await expect(page.getByLabel('Session duration')).toHaveCount(0)
  const depth = page.getByLabel('Lesson depth', { exact: true })
  const difficulty = page.getByLabel('Difficulty', { exact: true })
  await expect(depth.locator('option:checked')).toHaveText('Any depth')
  await expect(difficulty.locator('option:checked')).toHaveText('Any difficulty')
  await depth.selectOption('Quick')
  await difficulty.selectOption('Beginner')
  const request = () =>
    page
      .waitForRequest((r) => r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      .then((r) => r.postDataJSON().contents[0].parts[0].text)
  const batch = request()
  await page.getByText('Generate questions', { exact: false }).click()
  expect(await batch).toContain('"depth":"Quick"')
  await expect(page.getByText('Curiosity 5')).toBeVisible()
  await depth.selectOption('')
  await difficulty.selectOption('')
  const lesson = request()
  await page.locator('.discoveryItem').first().getByText('Generate lesson →').click()
  expect(await lesson).toContain(
    'interactive lesson on "Curiosity 0". Target difficulty "Easy". Lesson depth: Quick'
  )
  await expect(page.getByText('Choose the even number.')).toBeVisible()
})

test('homepage rabbit hole opens an editable question without generating a lesson', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let requests = 0
  page.on('request', (r) => {
    if (r.url().includes('streamGenerateContent')) requests++
  })
  await page.goto('/')
  await page.waitForSelector('.painted')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('MORE FOLDS')
  await page.screenshot({
    path: 'scratch/brand-mobile.png',
    fullPage: true,
    animations: 'disabled',
  })
  await page.getByRole('link', { name: /German history at 2 AM/ }).click()
  await expect(page).toHaveURL(/\/learn\?topic=/)
  const draft = page.getByLabel('Topic', { exact: true })
  await expect(draft).toHaveValue(/Berlin Wall/)
  await draft.fill('How did Berlin change after 1989?')
  expect(requests).toBe(0)
})

test('Passport earns neurons, follows on-demand Rabbit Hole paths and reopens them offline', async ({
  page,
}) => {
  const errors = await setup(page)
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes('streamGenerateContent'))
      requests.push(req.postData() || '')
  })
  await page.goto('/app')
  await expect(page.locator('.passportStrip')).toContainText('1,000,000 neurons')
  await expect(page.getByLabel('Topic', { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'What are we learning today?' }).click()
  await page.getByLabel('Topic', { exact: true }).fill('Parity of numbers')
  await page.getByRole('button', { name: 'Generate lesson' }).click()
  await page.getByRole('button', { name: 'B · Four' }).click()
  await expect(page.getByText('Correct · Four')).toBeVisible()
  await page.getByText('Continue →').click()
  await page.getByRole('button', { name: 'Complete lesson' }).click()
  await expect(page.getByText('Lesson complete · +300 neurons')).toBeVisible()
  expect(requests).toHaveLength(1)
  await page.getByRole('button', { name: /Go sideways/ }).click()
  await expect(page.locator('.rabbitPath')).toHaveCount(3)
  expect(requests).toHaveLength(2)
  expect(requests[1]).not.toContain('Four is divisible')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#rabbit').screenshot({ path: 'scratch/rabbit.png' })
  await page.reload()
  await page.getByRole('button', { name: /How does a parity bit/ }).click()
  await expect(page.locator('.parentStudy')).toHaveText(/Numbers in pairs/)
  expect(requests).toHaveLength(3)
  expect(requests[2]).toContain('One extra bit')
  await page.locator('.parentStudy').click()
  await expect(page.getByRole('link', { name: /Reopen lesson/ })).toHaveCount(1)
  await page.getByText('View Passport').click()
  await expect(page.locator('.neuronTotal')).toHaveText('1,000,450')
  await expect(page.locator('.trail')).toContainText('Counting bits')
  await expect(page.locator('.stamps details')).toHaveCount(2)
  await expect(page.locator('.neuronWeek')).toContainText('+450')
  await page.screenshot({ path: 'scratch/passport.png', fullPage: true, animations: 'disabled' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({
    path: 'scratch/passportWide.png',
    fullPage: true,
    animations: 'disabled',
  })
  await page.goto('/recall')
  for (let i = 0; i < 2; i++) {
    await expect(page.getByText(new RegExp(3 - i + ' due'))).toBeVisible()
    if (await page.getByRole('button', { name: 'B · Four' }).isVisible())
      await page.getByRole('button', { name: 'B · Four' }).click()
    else {
      await page.getByLabel('Your answer').fill('Yes')
      await page.getByText('Check answer', { exact: true }).click()
      await page.getByText('I got it').click()
    }
    await page.getByText('Schedule next review').click()
  }
  await expect(page.getByText('1 due', { exact: false })).toBeVisible()
  await page.goto('/passport')
  await expect(page.locator('.neuronTotal')).toHaveText('1,000,550')
  await expect(page.locator('#mastery summary')).toContainText('0 recalled')
  await page.locator('.badge').click()
  await page.getByRole('button', { name: 'Manage key' }).click()
  await page.getByText('Wipe key').click()
  await page.keyboard.press('Escape')
  await page.locator('.trail a').first().click()
  await page.getByRole('link', { name: /Reopen lesson/ }).click()
  await expect(page.locator('.parentStudy')).toBeVisible()
  expect(requests).toHaveLength(3)
  await page.goto('/library')
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Backups' }).click()
  await page.getByText('Export JSON').click()
  await page.keyboard.press('Escape')
  const stream = await (await file).createReadStream()
  let content = ''
  for await (const chunk of stream) content += chunk
  const backup = JSON.parse(content)
  expect(
    backup.lessons.find((s: { rabbit?: unknown }) => s.rabbit).rabbit.paths.items
  ).toHaveLength(3)
  expect(backup.events.filter((e: { action?: string }) => e.action === 'complete')).toHaveLength(1)
  expect(errors).toEqual([])
})

import { zipSync, strToU8 } from 'fflate'
test('Engine sources extract PDF, Word and ebook passages only on request', async ({ page }) => {
  const paper = await page.context().newPage()
  await paper.setContent('<p>Evidence from penguin colonies.</p>')
  const pdf = await paper.pdf()
  await paper.close()
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await setup(page)
  const sent: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      sent.push(r.postData() || '')
  })
  await page.getByLabel('Topic', { exact: true }).fill('Explain the evidence')
  await page.locator('.sources > summary').click()
  await expect(page.locator('.sourceBody')).toContainText('can’t search the web')
  await page.getByLabel('Attach sources').setInputFiles([
    { name: 'research.pdf', mimeType: 'application/pdf', buffer: pdf },
    {
      name: 'book.epub',
      mimeType: 'application/epub+zip',
      buffer: Buffer.from(
        zipSync({
          'chapter.xhtml': strToU8('<html><body><p>Observations from book</p></body></html>'),
        })
      ),
    },
    {
      name: 'draft.docx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(
        zipSync({
          'word/document.xml': strToU8(
            '<w:document xmlns:w="urn:test"><w:p><w:t>Word material</w:t></w:p></w:document>'
          ),
        })
      ),
    },
  ])
  await expect(page.locator('.sources>summary')).toContainText('3 attached')
  await page.locator('.sourcePreview summary').click()
  await expect(page.locator('.sourcePreview')).toContainText('penguin colonies')
  await expect(page.locator('.sourcePreview')).toContainText('Observations from book')
  await expect(page.locator('.sourcePreview')).toContainText('Word material')
  await page.getByLabel('Remove draft.docx').click()
  expect(sent).toHaveLength(0)
  await page.screenshot({
    path: 'scratch/engineSources.png',
    fullPage: true,
    animations: 'disabled',
  })
  await page.getByText('Generate lesson').click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(sent[0]).toContain('penguin colonies')
  expect(sent[0]).toContain('Observations from book')
  expect(sent[0]).not.toContain('Word material')
  await page.locator('.sourceList summary').click()
  await expect(page.locator('.sourceList')).toContainText('research.pdf')
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.getByLabel('Your question').fill('Explain this again')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.locator('.response')).toBeVisible()
  expect(sent[1]).not.toMatch(/penguin colonies|attached excerpts|book.epub/)
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await page.locator('.stepQuestion .sources > summary').click()
  await page.getByText('Paste text', { exact: true }).click()
  await page.getByLabel('Source text').fill('An unrelated primary document')
  await page.getByRole('button', { name: 'Attach text' }).click()
  await page.getByLabel('Your question').fill('Use my pasted notes')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.locator('.response')).toHaveCount(2)
  expect(sent[2]).toContain('An unrelated primary document')
  expect(errors).toEqual([])
})

test('Engine key language, spinner verbs and 503 feedback', async ({ page }) => {
  await page.goto('/app')
  await expect(page.locator('.badge')).toContainText('Add engine')
  await page.locator('.badge').click()
  await expect(page.getByRole('heading', { name: 'Add a key to start the engine' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Helium free' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(page.getByLabel('Thinking mode', { exact: true })).toHaveValue('Standard')
  await page.keyboard.press('Escape')
  await setup(page)
  await page.getByLabel('Topic', { exact: true }).fill('test engine outage')
  await page.getByText('Generate lesson').click()
  await expect(page.locator('.job')).toContainText('Warming the engine')
  await expect(page.locator('.job')).toContainText('Unfolding the topic')
  await expect(page.locator('.error[role=alert]')).toContainText(
    'Our engines are frying. Try again later.'
  )
  await expect(page.getByRole('button', { name: 'Switch engine' })).toBeVisible()
})

test('Engine key survives a fresh tab, switches storage immediately and can be wiped', async ({
  page,
  context,
}) => {
  await setup(page)
  const tab = await context.newPage()
  await page.close()
  await tab.goto('/app')
  await expect(tab.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  await tab.locator('.badge').click()
  await tab.getByRole('button', { name: 'Manage key' }).click()
  await expect(tab.getByLabel('Remember in browser')).toBeChecked()
  await tab.getByLabel('Session only').check()
  await tab.reload()
  await expect(tab.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  const other = await context.newPage()
  await other.goto('/learn')
  await expect(
    other.locator('.learnComposer').getByText('Add engine', { exact: true })
  ).toBeEnabled()
  await expect(other.locator('.badge')).toHaveText(/Add engine/i)
  await tab.locator('.badge').click()
  await tab.getByRole('button', { name: 'Manage key' }).click()
  await expect(tab.getByLabel('Session only')).toBeChecked()
  await tab.getByLabel('Remember in browser').check()
  await other.reload()
  await expect(other.locator('.badge')).toHaveAccessibleName(/Gemini free/i)
  await tab.getByText('Wipe key', { exact: true }).click()
  await tab.reload()
  await other.reload()
  for (const p of [tab, other]) {
    await expect(p.locator('.badge')).toHaveText(/Add engine/i)
    await expect(
      p.evaluate(() => !localStorage.getItem('unfold.key') && !sessionStorage.getItem('unfold.key'))
    ).resolves.toBe(true)
  }
})

function oralFixture(body: string, index: () => number) {
  if (body.includes('Assess against each rubric criterion')) {
    return {
      correct: false,
      criteriaMet: ['You chose the right number of pairs.'],
      gaps: ['Explain why no socks are left.'],
      misconceptions: [],
      followUp: 'How many socks would seven pairs use?',
      confidenceGuidance: 'Check by multiplying.',
    }
  }
  const criteria = 'Show divisibility by two.'
  if (body.includes('Open a five-round oral exam'))
    return { question: 'Explain parity in your own words.', criteria }
  if (!body.includes('Grade one oral exam answer')) return
  const i = index()
  const feedback = [
    'You named the two cases.',
    'Explain why that works.',
    'Try forming pairs.',
    'You found the leftover.',
    'Each pair accounts for two.',
  ][i]
  const verdict = ['solid', 'partial', 'revisit', 'solid', 'solid'][i]
  if (body.includes('Final round.'))
    return { feedback, verdict, takeaway: 'Try grouping thirteen pebbles.' }
  const question = [
    'How does this relate to division?',
    'What does the remainder tell you?',
    'Can you pair up five stones?',
    'Why do six stones pair up?',
  ][i]
  return { feedback, verdict, next: { question, criteria } }
}

test('Library Sources saves only on request and reuses extracted text in a lab and lesson', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 810 })
  const errors = await setup(page)
  const sent: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      sent.push(r.postData() || '')
  })
  await page.locator('.sources>summary').click()
  await page.getByLabel('Attach sources').setInputFiles(
    ['keep.txt', 'private.txt'].map((name) => ({
      name,
      mimeType: 'text/plain',
      buffer: Buffer.from('example from ' + name),
    }))
  )
  await page.getByLabel('Save keep.txt to Library').click()
  await expect(page.locator('.sourceItem').first()).toContainText('Saved')
  await page.getByRole('link', { name: 'View keep.txt in Library' }).click()
  await expect(page).toHaveURL(/library\?tab=sources&source=/)
  await expect(page.locator('.docText')).toContainText('example from keep.txt')
  await page.reload()
  await expect(page.locator('.docText')).toContainText('example from keep.txt')
  await page.goto('/sources')
  await expect(page).toHaveURL(/library\?tab=sources$/)
  await expect(page.locator('.docName')).toHaveCount(1)
  await expect(page.locator('.docName')).toHaveText('keep.txt')
  await page.getByText('View text').click()
  await expect(page.locator('.docText')).toContainText('example from keep.txt')
  await page.getByLabel('Source title', { exact: true }).fill('Number theory')
  await page.getByRole('button', { name: 'Rename' }).click()
  await expect(page.locator('.docName')).toHaveText('Number theory')
  await page.locator('.shelfActions').getByText('Lab', { exact: true }).click()
  await expect(page.locator('.sourceItem')).toContainText('Number theory')
  await page.getByLabel('Remove Number theory').click()
  await expect(page.locator('.sourceItem')).toHaveCount(0)
  await page.goto('/sources')
  await page.locator('.shelfActions').getByText('Lesson', { exact: true }).click()
  await expect(page).toHaveURL(/\/learn\?source=/)
  await expect(page.locator('.sourceItem')).toContainText('Number theory')
  await page.getByLabel('Remove Number theory').click()
  await page.getByText('Use saved sources').click()
  await page.locator('.pickerList button').click()
  await expect(page.locator('.sourceItem')).toContainText('Number theory')
  expect(sent).toHaveLength(0)
  await page.getByLabel('Topic', { exact: true }).fill('Test parity')
  await page.getByText('Generate lesson').click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  expect(sent[0]).toContain('example from keep.txt')
  expect(sent[0]).not.toContain('private.txt')
  await page.getByLabel('More lesson options').click()
  await page
    .getByRole('link', { name: /Cross-question me/ })
    .first()
    .click()
  await expect(page.locator('#claim')).toHaveValue('Numbers in pairs')
  await page.goto('/sources')
  await page.getByLabel('Delete Number theory').click()
  await page.getByText('Delete source', { exact: true }).click()
  await expect(page.locator('.docName')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Adaptive cross-questioning resumes, grades five rounds, records neurons and limits source sharing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 810 })
  const errors = await setup(page)
  const sent: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      sent.push(r.postData() || '')
  })
  await page.goto('/sources')
  await page.getByLabel('Add files to library').setInputFiles({
    name: 'paper.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Paper evidence about pairs'),
  })
  await page.locator('.shelfActions').getByText('Cross-question me').click()
  await expect(page.locator('.sourceItem')).toContainText('paper.txt')
  await page.locator('#claim').fill('Parity')
  expect(sent).toHaveLength(0)
  await page.getByText('Start five rounds').click()
  await expect(page.getByText('Explain parity in your own words.')).toBeVisible()
  expect(sent[0]).toContain('Paper evidence about pairs')
  const answers = [
    'Odd or even',
    'Division by two',
    'Unsure',
    'Two pairs plus one',
    'Three groups of two',
  ]
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('.oral')).toContainText(
      'Round ' + (i + 1) + ' of 5 / ' + ['Explain', 'Connect', 'Connect', 'Explain', 'Connect'][i]
    )
    await page.getByLabel('Your answer').fill(answers[i])
    await page
      .getByRole('button', { name: i === 4 ? 'Finish round five' : 'Submit answer' })
      .click()
    await expect(page.locator('.feedback')).toContainText('Round ' + (i + 1) + ' /')
    if (i === 0) {
      await page.reload()
      await expect(page.locator('.oral h2')).toContainText('How does this relate to division?')
      await page.screenshot({ path: 'scratch/crossRound.png', fullPage: true })
    }
  }
  await expect(page.getByText('3 of 5 solid answers')).toBeVisible()
  await expect(page.getByText('Try grouping thirteen pebbles.')).toBeVisible()
  expect(sent).toHaveLength(6)
  expect(sent[1]).toContain('Odd or even')
  expect(sent.slice(1).join('')).not.toContain('Paper evidence about pairs')
  await page.goto('/passport')
  await expect(page.locator('main')).toContainText('1,000,250')
  await page.goto('/cross')
  await page.getByText('Review answers', { exact: false }).click()
  await expect(page.locator('.answerLog article')).toHaveCount(5)
  expect(sent).toHaveLength(6)
  expect(errors).toEqual([])
})

test('Workspace hands off queued questions to Learn and keeps their settings until generation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 810 })
  const errors = await setup(page)
  await page.goto('/discover')
  await page.getByRole('switch', { name: 'Dynamic discovery' }).click()
  await page.getByText('Generate questions', { exact: false }).click()
  await page.locator('.discoveryItem').first().getByText('+ Queue').click()
  await expect(page.getByText('Queued ✓')).toBeVisible()
  const sent: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      sent.push(r.postData() || '')
  })
  await page.goto('/app')
  await expect(page.locator('main form,main .modes,main .sources')).toHaveCount(0)
  await page.getByRole('link', { name: /Curiosity 0/ }).click()
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('Curiosity 0')
  await expect(page.getByText('From your queue · Easy · Quick')).toBeVisible()
  expect(sent).toHaveLength(0)
  await page.getByRole('button', { name: 'Generate lesson' }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(JSON.parse(sent[0]).contents[0].parts[0].text).toContain(
    'interactive lesson on "Curiosity 0". Target difficulty "Easy". Lesson depth: Quick'
  )
  await page.goto('/app')
  await expect(page.getByText('Find a question in Discover')).toBeVisible()
  await expect(page.locator('.deskShelves')).not.toContainText('Curiosity 0')
  expect(errors).toEqual([])
})

test('Legacy Workspace deep links open editable drafts in Learn without an engine', async ({
  page,
}) => {
  const question = 'Why does 2 + 2 = 4? & π'
  await page.goto('/app?topic=' + encodeURIComponent(question))
  await expect(page).toHaveURL(/\/learn\?topic=/)
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue(question)
  await page
    .locator('.learnComposer')
    .getByRole('link', { name: /Turn this question into a lab/ })
    .click()
  await expect(page.getByLabel('What do you want to build?')).toHaveValue(question)
})

test('Discover offers another set after the last question and keeps the queue', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 })
  const errors = await setup(page)
  await page.goto('/discover')
  await page.getByRole('switch', { name: 'Dynamic discovery' }).click()
  await page.getByLabel('Search topics').fill('Music')
  await page.getByRole('button', { name: /Generate questions/ }).click()
  const cards = page.locator('.discoveryItem')
  await expect(cards).toHaveCount(6)
  await cards.first().getByText('+ Queue').click()
  await expect(cards.first()).toContainText('Queued')
  const more = page.getByRole('button', { name: 'Show me another set' })
  await more.click()
  await expect(page.getByText('Fresh 0', { exact: true })).toBeInViewport()
  await expect(page.getByLabel('Search topics')).toHaveValue('Music')
  await expect(page.getByRole('link', { name: /Open in Learn/ })).toBeVisible()
  await more.click()
  await expect(page.getByText(/Those questions were repeats/)).toBeInViewport()
  await expect(cards.first()).toContainText('Fresh 0')
  await expect(more).toBeEnabled()
  expect(errors).toEqual([])
})

test('Discover separates free rabbit holes from on-demand engine requests', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  const errors = await setup(page)
  const posts: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      posts.push(r.postData() || '')
  })
  await expect(page.locator('.seeds,.deskDares')).toHaveCount(0)
  await page.goto('/discover')
  await expect(page.locator('.seeds button')).toHaveCount(6)
  const toggle = page.getByRole('switch', { name: 'Dynamic discovery' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('.seeds')).toHaveCount(0)
  await expect(page.getByLabel('Difficulty', { exact: true })).toBeHidden()
  expect(posts).toHaveLength(0)
  await page.getByLabel('Search topics').fill('Music')
  await page.getByRole('button', { name: /Generate questions/ }).click()
  await expect(page.locator('.discoveryItem')).toHaveCount(6)
  expect(
    await page
      .locator('.discoveryItem .engraving')
      .evaluateAll((elements) => elements.map((el) => el.getAttribute('data-motif')))
  ).toEqual(['quantum', 'ai', 'botany', 'astrophysics', 'cooking', 'zoology'])
  await toggle.click()
  await expect(page.locator('.seeds button')).toHaveCount(6)
  await toggle.click()
  await expect(page.locator('.discoveryItem')).toHaveCount(6)
  await page.reload()
  await expect(page.locator('.discoveryItem')).toHaveCount(6)
  await toggle.click()
  await page.locator('.seeds button').first().click()
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue(/vacuum/)
  expect(posts).toHaveLength(1)
  expect(posts[0]).toContain('Music')
  expect(errors).toEqual([])
})

test('Reading controls replace the mobile dock and stay clear of lesson content', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 })
  const errors = await setup(page)
  await page.getByLabel('Topic', { exact: true }).fill('Numbers')
  await page.getByText('Generate lesson', { exact: true }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  await expect(page.locator('.phoneDock')).toBeHidden()
  await expect(page.getByText('Learning tools')).toHaveCount(0)
  await expect(page.getByText('Gemini tutor')).toHaveCount(0)
  for (const width of [320, 375, 412, 768]) {
    await page.setViewportSize({ width, height: 568 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.locator('.lessonFoot')).toBeInViewport({ ratio: 0.99 })
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect(page.locator('.lessonFoot')).toBeInViewport({ ratio: 0.99 })
    expect(
      await page.evaluate(
        () =>
          document.querySelector('.reading article')!.getBoundingClientRect().bottom <=
          document.querySelector('.lessonFoot')!.getBoundingClientRect().top + 1
      )
    ).toBe(true)
  }
  await page.setViewportSize({ width: 375, height: 740 })
  await page.getByText('Continue →').click()
  await expect(page.getByText('Complete lesson', { exact: true })).toBeInViewport()
  await page.getByText('Previous', { exact: true }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  await page.getByRole('link', { name: 'Back to Learn' }).click()
  await expect(page.getByText('Continue learning')).toBeVisible()
  await expect(page.locator('.phoneDock')).toBeVisible()
  expect(errors).toEqual([])
})

test('Library keeps saved source drafts and searches across sections on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('generativelanguage.googleapis.com')) requests.push(r.url())
  })
  await page.goto('/library')
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'Paper')
  const nav = page.getByRole('navigation', { name: 'Library sections' })
  const lessons = nav.getByRole('link', { name: /Lessons/ })
  const labs = nav.getByRole('link', { name: /Labs/ })
  const sources = nav.getByRole('link', { name: /Sources/ })
  await expect(lessons).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: 'Source Library' })).toHaveCount(0)
  await sources.click()
  await expect(sources).toHaveAttribute('aria-current', 'page')
  await page.getByText('+ Save notes').click()
  await page.getByLabel('Note title').fill('Field notes')
  await page.getByLabel('Note text').fill('Private source text')
  await labs.click()
  await expect(page.getByRole('link', { name: 'Create a lab' })).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Note text')).toHaveValue('Private source text')
  await page.getByRole('button', { name: 'Save notes' }).click()
  await expect(page.locator('.docName')).toContainText('Field notes')
  await expect(sources).toContainText('1')
  await lessons.click()
  await page.getByLabel('Search library').fill('other')
  await expect(sources).toContainText('0')
  await page.getByLabel('Search library').fill('field')
  await expect(sources).toContainText('1')
  await sources.click()
  await expect(page.getByLabel('Search library')).toHaveValue('field')
  await expect(page.locator('.docName')).toContainText('Field notes')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: 'Backups' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const stream = await (await download).createReadStream()
  let content = ''
  for await (const chunk of stream) content += chunk
  expect(content).not.toContain('Private source text')
  expect(requests).toHaveLength(0)
})

test('Header changes engine and thinking together and uses the saved choices on the next request', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 })
  const errors = await setup(page)
  const calls: { url: string; level: string }[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      calls.push({
        url: r.url(),
        level: r.postDataJSON().generationConfig.thinkingConfig.thinkingLevel,
      })
  })
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  const control = page.getByRole('button', { name: /Engine and thinking mode/ })
  await expect(control).toHaveAccessibleName(/Helium · Standard/)
  await control.click()
  const drawer = page.getByRole('dialog')
  await drawer.getByRole('button', { name: 'Hydrogen free' }).click()
  await expect(drawer.locator('.tile')).toHaveCount(8)
  await expect(drawer.locator('.tile.selected')).toHaveAccessibleName('Hydrogen free')
  await drawer.getByLabel('Thinking mode').selectOption('Deep')
  await expect(drawer.getByText('gemini-4-hydrogen')).toBeVisible()
  await expect(drawer.getByText(/step by step/)).toBeVisible()
  await drawer.getByRole('button', { name: 'Done' }).click()
  await expect(control).toHaveAccessibleName(/Hydrogen · Deep/)
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('Parity')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.reload()
  await expect(control).toHaveAccessibleName(/Gemini free.*Hydrogen · Deep/)
  expect(calls).toHaveLength(0)
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  await page.getByText('Generate lesson', { exact: true }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  expect(calls).toHaveLength(1)
  expect(calls[0].url).toContain('gemini-4-hydrogen:')
  expect(calls[0].level).toBe('MEDIUM')
  expect(errors).toEqual([])
})

test('Lesson depth persists and changes lesson scope without changing thinking mode', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await setup(page)
  await page.locator('.lessonOptions summary').click()
  const depth = page.getByLabel('Lesson depth')
  await expect(depth).toHaveValue('Standard')
  await expect(depth.locator('option')).toHaveText([
    'Quick',
    'Standard',
    'In-depth',
    'Comprehensive',
  ])
  await depth.selectOption('Comprehensive')
  await expect(page.getByText(/final challenge/)).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
  await page.reload()
  await expect(page.locator('.badge')).toHaveAccessibleName(/Gemini free.*Standard/)
  await page.locator('.lessonOptions summary').click()
  await expect(depth).toHaveValue('Comprehensive')
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  const request = page.waitForRequest(
    (r) => r.method() === 'POST' && r.url().includes('streamGenerateContent')
  )
  await page.getByText('Generate lesson', { exact: true }).click()
  const body = (await request).postDataJSON()
  expect(body.contents[0].parts[0].text).toContain('Aim for 15–18 varied blocks')
  expect(JSON.stringify(body)).not.toContain('durationMinutes')
  await expect(page.getByText('Choose the even number.')).toBeVisible()
})

test('Continue lesson appends steps, preserves bookmarks and awards completion once', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 })
  const errors = await setup(page)
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  await page.getByText('Generate lesson', { exact: true }).click()
  await page.getByLabel('Bookmark step').click()
  await page.getByText('Continue →').click()
  const url = page.url()
  await page.getByText('Complete lesson', { exact: true }).click()
  await expect(page.getByText('Lesson complete · +300 neurons')).toBeVisible()
  const deeper = page.waitForRequest(
    (r) => r.url().includes('streamGenerateContent') && r.method() === 'POST'
  )
  await page.getByRole('button', { name: /Go deeper/ }).click()
  expect((await deeper).postData()).toContain('underlying mechanism')
  await expect(page.getByText('Two pairs make four.')).toBeVisible()
  await expect(page).toHaveURL(url)
  await page.goto('/learn')
  await page.getByText('Continue learning').click()
  await expect(page.getByText('Two pairs make four.')).toBeVisible()
  await expect(page.locator('.lessonRail button')).toHaveCount(5)
  await expect(page.locator('.lessonRail button').first()).toHaveAttribute('data-saved', 'true')
  await page.getByText('Continue →').click()
  await page.getByText('Continue →').click()
  await page.getByText('Complete lesson', { exact: true }).click()
  await expect(page.getByText('Lesson complete', { exact: true })).toBeVisible()
  const challenge = page.waitForRequest(
    (r) => r.url().includes('streamGenerateContent') && r.method() === 'POST'
  )
  await page.getByRole('button', { name: /Challenge this/ }).click()
  const prompt = (await challenge).postData()
  expect(prompt).toContain('credible objection')
  expect(prompt).toContain('Adding pairs')
  await expect(page.locator('.lessonRail button')).toHaveCount(8)
  await expect(page).toHaveURL(url)
  await page.goto('/app')
  await expect(page.locator('.passportStrip')).toContainText('1,000,400 neurons')
  expect(errors).toEqual([])
})

test('Personalized discovery remembers skips and sends preferences only on request', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 })
  const errors = await setup(page)
  const posts: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      posts.push(r.postData() || '')
  })
  await page.goto('/learn/cards')
  await page.getByLabel('Set title').fill('Private geology set')
  await page.getByRole('textbox', { name: 'Front', exact: true }).fill('Quartz')
  await page.getByRole('textbox', { name: 'Back', exact: true }).fill('SiO₂')
  await page.getByRole('button', { name: 'Save & study' }).click()
  await expect(page.getByRole('heading', { name: 'Quartz' })).toBeVisible()
  await page.goto('/discover')
  await page.getByRole('switch', { name: 'Dynamic discovery' }).click()
  await page.getByRole('button', { name: /Generate questions/ }).click()
  const cards = page.locator('.discoveryItem')
  await cards.first().getByText('+ Queue').click()
  await cards.first().getByText('Queued ✓').click()
  await expect(page.getByText('Curiosity queue')).toHaveCount(0)
  await cards.first().getByText('+ Queue').click()
  expect(posts[0]).not.toContain('Private geology set')
  expect(posts[0]).not.toContain('Quartz')
  await cards.nth(1).getByText('Not interested').click()
  await expect(cards).toHaveCount(5)
  await page.reload()
  await expect(cards).toHaveCount(5)
  await page.getByText('Skipped this set (1)').click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cards).toHaveCount(6)
  await cards.nth(2).getByText('Not interested').click()
  await expect(cards).toHaveCount(5)
  expect(posts).toHaveLength(1)
  await page.getByRole('button', { name: 'Show me another set' }).click()
  await expect(cards.first()).toContainText('Fresh 0')
  expect(posts[1].replaceAll('\\', '')).toContain('"notInterested":["Curiosity 2"]')
  expect(posts[1].replaceAll('\\', '')).toContain('"queued":["Curiosity 0"]')
  expect(errors).toEqual([])
})

test('Selected passage offers four inline actions and a custom question', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  const errors = await setup(page)
  const posts: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      posts.push(r.postData() || '')
  })
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  await page.getByText('Generate lesson', { exact: true }).click()
  const passage = page.locator('.standfirst')
  const tools = page.getByRole('group', { name: 'Ask about selection' })
  const select = async () => {
    await passage.evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      window.getSelection()!.removeAllRanges()
      window.getSelection()!.addRange(range)
    })
    await expect(tools).toBeInViewport()
  }
  await select()
  await expect(tools.getByRole('button')).toHaveCount(4)
  expect(posts).toHaveLength(1)
  await tools.getByText('Why?').click()
  await expect(page.locator('.response')).toContainText('Answered by tutor.')
  expect(posts[1].replaceAll('\\', '')).toContain('"selectedPassage":"Parity in numbers."')
  await select()
  await tools.getByText('Show visually').click()
  await expect(page.locator('.response').last()).toContainText('Trace the relationships.')
  await select()
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.locator('.stepQuote')).toContainText('Parity in numbers.')
  await page.getByLabel('Your question').fill('Does this work for zero?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.locator('.response')).toHaveCount(3)
  expect(posts[3]).toContain('Does this work for zero?')
  await page.getByText('Continue →').click()
  await expect(tools).toHaveCount(0)
  await expect(page.locator('.response')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Engine visualizer switches scenes, pauses and minimizes without engine calls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const posts: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('generativelanguage')) posts.push(r.url())
  })
  await page.goto('/observatory')
  const scene = page.locator('.signal')
  await expect(scene).toBeVisible()
  await page.getByLabel('Expand visualizer').click()
  await page.getByLabel('Pause animation').click()
  await expect(page.getByLabel('Play animation')).toBeVisible()
  for (const name of ['Tunnel', 'Synapse', 'Spectrum']) {
    const tab = page.getByRole('button', { name, exact: true })
    await tab.click()
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    await expect
      .poll(() => scene.locator('canvas').evaluate((el: HTMLCanvasElement) => el.width))
      .toBeGreaterThan(300)
    await scene.screenshot({ path: 'scratch/scope' + name + '.png' })
  }
  await page.getByLabel('Minimize visualizer').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(posts).toHaveLength(0)
})

test('Installed reader opens saved lessons after a cold offline launch', async ({
  page,
  context,
}) => {
  const errors = await setup(page)
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  await page.getByText('Generate lesson', { exact: true }).click()
  await expect(page.getByText('Choose the even number.')).toBeVisible()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.display).toBe('standalone')
  for (const icon of manifest.icons) {
    const response = await page.request.get(icon.src)
    expect(response.headers()['content-type']).toContain('image/png')
    expect((await response.body()).readUInt32BE(16)).toBe(parseInt(icon.sizes))
  }
  await context.setOffline(true)
  const cold = await context.newPage()
  await cold.goto('/app')
  await cold
    .getByText(/Numbers in pairs/)
    .first()
    .click()
  await expect(cold.getByText('Choose the even number.')).toBeVisible()
  await cold.getByText('Continue →').click()
  await expect(cold.getByText(/Can 14 socks/)).toBeVisible()
  await cold.reload()
  await expect(cold.getByText(/Can 14 socks/)).toBeVisible()
  expect(errors).toEqual([])
})

test('No-key study set imports, reviews and jumps to saved content on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 })
  const calls: string[] = []
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().includes('generativelanguage')) calls.push(r.url())
  })
  await page.goto('/app')
  await page.getByRole('link', { name: /Make flashcards/ }).click()
  await page.getByLabel('Set title').fill('Field guide')
  await page.getByText('Paste multiple cards').click()
  await page.getByLabel('Paste cards').fill('Bad row')
  await page.getByText('Import cards').click()
  await expect(page.locator('.deckEditor').getByRole('alert')).toContainText('line 1')
  await page.getByLabel('Paste cards').fill('Largest ocean :: Pacific\nTallest mountain\tEverest')
  await page.getByText('Import cards').click()
  await expect(page.getByRole('textbox', { name: 'Back', exact: true }).last()).toHaveValue(
    'Everest'
  )
  await page.getByRole('button', { name: /Add card/ }).click()
  await page.getByRole('button', { name: 'Remove card 3' }).click()
  await page.getByRole('button', { name: 'Save & study' }).click()
  await expect(page.getByRole('heading', { name: 'Largest ocean' })).toBeVisible()
  await page.getByText('Show answer', { exact: true }).click()
  await expect(page.getByText('Pacific', { exact: true })).toBeVisible()
  await page.getByText('Got it', { exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Review scheduled')
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('Trench depth')
  await page.keyboard.press('Escape')
  await page.goto('/library')
  await page.getByLabel('Search library').fill('Everest')
  await expect(page.getByRole('heading', { name: 'Field guide' })).toBeVisible()
  await page.getByLabel('Command palette').click()
  await page.getByLabel('Search commands').fill('Everest')
  await page.getByRole('option', { name: /Step 2.*Field guide/i }).click()
  await expect(page.getByText('Tallest mountain', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByLabel('Command palette').click()
  await page.getByLabel('Search commands').fill('trench')
  await page.getByRole('option', { name: /Notes.*Field guide/i }).click()
  await expect(page.getByRole('textbox', { name: 'Notes', exact: true })).toHaveValue(
    'Trench depth'
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Finish set' }).click()
  await expect(page.getByText(/You recalled 1 of 2/)).toBeVisible()
  await page.goto('/recall')
  await expect(page.getByText('1 due / 2 cards')).toBeVisible()
  await page.getByText('Show answer', { exact: true }).click()
  await page.getByText('Practice again', { exact: true }).click()
  await expect(page.getByText('0 due / 2 cards')).toBeVisible()
  expect(calls).toEqual([])
  expect(errors).toEqual([])
})

test('The desk keeps draft topics separate from suggested questions', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 660 })
  await page.goto('/learn')
  await page.getByLabel('Topic', { exact: true }).fill('My unfinished question')
  await page.getByRole('navigation', { name: 'Quick navigation' }).getByText('Desk').click()
  await expect(page.locator('.startLesson')).toContainText('My unfinished question')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByText('Find a question in Discover').click()
  await page.locator('.seeds button').first().click()
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue(/vacuum/)
  await page.getByRole('navigation', { name: 'Quick navigation' }).getByText('Desk').click()
  await page.locator('.startLesson').click()
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('My unfinished question')
  await page.getByText('Clear', { exact: true }).click()
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('')
})

test('The no-key slope lesson saves retries, teaches transfer and identifies gaps', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 790 })
  const calls: string[] = [],
    errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (request.url().includes('generativelanguage')) calls.push(request.url())
  })
  await page.goto('/learn')
  await page.getByRole('link', { name: /How steep is a climb/ }).click()
  const next = page.getByText('Continue →', { exact: true })
  await page.getByRole('button', { name: 'A · The 8 m path' }).click()
  await expect(page.getByText(/Picture stretching/)).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector('.answerNote')!.getBoundingClientRect().bottom <=
          document.querySelector('.lessonFoot')!.getBoundingClientRect().top
      )
    )
    .toBe(true)
  await expect(page.locator('.solution')).toHaveCount(0)
  const url = page.url()
  await page.reload()
  await expect(page.getByRole('button', { name: /A · The 8 m path/ })).toBeDisabled()
  await page.getByRole('button', { name: 'B · The 4 m path' }).click()
  await expect(page.getByText('Corrected on retry')).toBeVisible()
  await next.click()
  const slope = page.getByRole('group', { name: 'Explore slope' })
  await expect(slope).toContainText('+0.5 m/m')
  await page.getByLabel('Horizontal distance').press('End')
  await expect(slope).toContainText('halved the slope')
  await page.getByRole('slider', { name: 'Height change' }).press('Home')
  await expect(slope).toContainText('−0.375 m/m')
  for (const width of [320, 390, 960]) {
    await page.setViewportSize({ width, height: 780 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width
    )
  }
  await page.setViewportSize({ width: 375, height: 790 })
  await next.click()
  await expect(page.locator('article')).toContainText('Finish minus start')
  await next.click()
  await page
    .getByLabel('Your answer')
    .fill('The tank loses 12 L over 4 minutes, so −3 L/min. After another minute, 3 L.')
  await page.reload()
  await expect(page.getByLabel('Your answer')).toHaveValue(/tank loses/)
  await page.getByText('Check answer', { exact: true }).click()
  await expect(page.locator('.solution li')).toHaveCount(3)
  await page.getByRole('checkbox', { name: /Find the total change/ }).check()
  await page.getByText('I got it', { exact: true }).click()
  await next.click()
  await expect(page.locator('.openChecks')).toContainText('1 check left')
  await page.getByText('Complete lesson', { exact: true }).click()
  const review = page.getByRole('region', { name: 'Practice results' })
  await expect(review).toContainText('2 / 3 checked')
  await expect(review).toContainText('With help')
  await expect(review).toContainText('Self-checked')
  await expect(review).toContainText('Unanswered')
  await review.getByText('Revisit step 5').click()
  await page.getByLabel('Your answer').fill('It drops 80 cm each metre, four times the 20 cm rise.')
  await page.getByText('Check answer', { exact: true }).click()
  await page.getByText('I got it', { exact: true }).click()
  await expect(review).toContainText('3 / 3 checked')
  await review.getByText('Revisit step 1').click()
  await expect(page.getByText('Practice again')).toBeVisible()
  await page.goto('/learn/slope')
  await expect(page).toHaveURL(url)
  await page.goto('/recall')
  await expect(page.getByText('0 due / 3 cards')).toBeVisible()
  expect(calls).toEqual([])
  expect(errors).toEqual([])
})

test('Generate an application in one request, retry and self-assess on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await setup(page)
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('streamGenerateContent'))
      requests.push(r.postData() || '')
  })
  await page.getByLabel('Topic', { exact: true }).fill('Numbers')
  await page.locator('.stickingPoint summary').click()
  await page.getByLabel('What part is confusing?').fill('I cannot tell which numbers make pairs')
  await page.getByText('Generate lesson', { exact: true }).click()
  await page.getByRole('button', { name: 'A · Three' }).click()
  await expect(page.getByText('Check divisibility.')).toBeVisible()
  await page.getByRole('button', { name: 'B · Four' }).click()
  await expect(page.getByText('Corrected on retry')).toBeVisible()
  await page.getByText('Continue →', { exact: true }).click()
  await expect(page.getByText(/Can 14 socks/)).toBeVisible()
  await expect(page.getByText(/Seven pairs/)).toHaveCount(0)
  await page.getByLabel('Your answer').fill('7 pairs with zero left')
  await page.getByText('Check answer', { exact: true }).click()
  await expect(page.getByText(/Seven pairs/)).toBeVisible()
  await page.getByText('Needs review', { exact: true }).click()
  await page.getByText('Complete lesson', { exact: true }).click()
  await expect(page.getByText('Revisit step 2')).toBeVisible()
  expect(requests).toHaveLength(1)
  expect(requests[0]).toContain('I cannot tell which numbers make pairs')
  expect(requests[0]).toContain('application')
  expect(errors).toEqual([])
})

test('An engine critique allows revision before marking and keeps it assisted', async ({
  page,
}) => {
  const errors = await setup(page)
  await page.getByLabel('Topic', { exact: true }).fill('Parity')
  await page.getByText('Generate lesson', { exact: true }).click()
  await page.getByText('Continue →', { exact: true }).click()
  await page.getByLabel('Your answer').fill('Seven pairs')
  await page.getByText('Evaluate with Gemini').click()
  await expect(page.getByText('Explain why no socks are left.')).toBeVisible()
  await expect(page.locator('.solution')).toHaveCount(0)
  await page.getByText('Revise answer').click()
  await expect(page.getByLabel('Your answer')).toHaveValue('Seven pairs')
  await page.getByLabel('Your answer').fill('Seven pairs of two use all fourteen socks.')
  await page.getByText('Check answer', { exact: true }).click()
  await page.getByText('I got it', { exact: true }).click()
  await expect(page.getByText('Corrected on retry')).toBeVisible()
  await page.getByText('Complete lesson', { exact: true }).click()
  await expect(page.locator('.checkpoints')).toContainText('With help')
  await expect(page.locator('.checkpoints')).toContainText('Revisit step 1')
  expect(errors).toEqual([])
})
