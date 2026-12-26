/**
 * Plays the game in a real browser, on a screen and in a pretend Quest, and
 * fails on any page or shader error. It cannot say how it feels, or how fast a
 * real Quest runs it.
 *
 * The checks share nothing, so they run side by side. Name some to run only those:
 *   npm run test:browser -- screen quest
 */
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const SHOTS = 'tests/browser/shots'
const check = (ok, message) => { if (!ok) throw new Error(message) }

await mkdir(SHOTS, { recursive: true })
const server = await createServer({ server: { port: 5199, strictPort: true } })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist'],
})
let failed = false
const only = process.argv.slice(2)
const running = []

async function open(query, size) {
  const page = await browser.newPage({ viewport: size })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  if (query === 'quest') {
    // Chrome's own XR has no headset behind it, and the pretend Quest will not replace it.
    await page.addInitScript(() => { delete Navigator.prototype.xr })
    await page.addInitScript({ path: 'node_modules/iwer/build/iwer.min.js' })
    await page.addInitScript(() => {
      window.quest = new IWER.XRDevice(IWER.metaQuest3)
      window.quest.installRuntime()
    })
  }
  await page.goto(`http://127.0.0.1:5199/`)
  await page.waitForFunction(() => window.__winter)
  await page.waitForTimeout(1500)
  return { page, errors }
}

function run(name, test) {
  if (only.length > 0 && !only.some((part) => name.startsWith(part))) return
  const started = Date.now()
  const took = () => `${((Date.now() - started) / 1000).toFixed(1)} s`
  running.push(test().then(
    () => console.log(`ok   ${name} (${took()})`),
    (error) => {
      failed = true
      console.log(`FAIL ${name} (${took()})\n     ${error.message}`)
    },
  ))
}

run('screen: hold to raise, both copies of the snow agree, start again', async () => {
  const { page, errors } = await open('', { width: 1200, height: 800 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/screen-start.png` })
  await page.mouse.move(520, 400)
  await page.mouse.down()
  await page.waitForTimeout(1300)
  await page.mouse.up()
  await page.mouse.move(690, 440)
  await page.mouse.down()
  await page.mouse.move(760, 500, { steps: 12 })
  await page.waitForTimeout(900)
  await page.mouse.up()
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${SHOTS}/screen-raised.png` })
  await page.waitForFunction(() => window.__winter.isSettled(), null, { timeout: 15000 })
  const worst = await page.evaluate(() => {
    const { world, drawn } = window.__winter
    let worst = 0
    let most = 0
    for (let x = -50; x <= 50; x += 5) {
      for (let z = -50; z <= 50; z += 5) {
        const walked = world.field.getOffset(x, z)
        most = Math.max(most, walked)
        worst = Math.max(worst, Math.abs(walked - drawn(x, z)))
      }
    }
    return { worst, most }
  })
  check(worst.most > 4, `no snow was raised (highest ${worst.most})`)
  check(worst.worst < 0.6, `drawn and walked snow differ by ${worst.worst}`)
  await page.click('#again')
  await page.waitForTimeout(300)
  const left = await page.evaluate(() => Math.max(...window.__winter.world.field.raised) + window.__winter.drawn(0, 10))
  check(left === 0, 'start again left snow behind')
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('cold: the room turns blue over seconds', async () => {
  const { page, errors } = await open('', { width: 1200, height: 800 })
  await page.fill('#cold', '100')
  await page.waitForTimeout(300)
  check(await page.evaluate(() => window.__winter.world.cold) < 0.6, 'the cold jumped')
  await page.waitForFunction(() => window.__winter.world.cold === 1)
  await page.screenshot({ path: `${SHOTS}/screen-coldest.png` })
  await page.mouse.move(600, 120)
  for (let i = 0; i < 12; i += 1) await page.mouse.wheel(0, -400)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${SHOTS}/screen-close.png` })
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('phone-sized screen has no errors', async () => {
  const { page, errors } = await open('', { width: 390, height: 780 })
  await page.screenshot({ path: `${SHOTS}/phone.png` })
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('quest: pretend headset: place, raise with a bare hand, lose the hand, leave, return', async () => {
  const { page, errors } = await open('quest', { width: 1200, height: 800 })
  // An impatient second press must not ask for a second session.
  await page.evaluate(() => {
    const button = document.querySelector('#enter')
    button.click()
    button.click()
  })
  await page.waitForTimeout(1500)
  check(!(await page.isVisible('[role=alert]')), `pressing twice: ${await page.textContent('[role=alert]').catch(() => '')}`)
  const pinch = (value) => page.evaluate((v) => {
    window.quest.hands.right.updatePinchValue(v)
  }, value)
  await page.evaluate(() => {
    const { quest } = window
    quest.primaryInputMode = 'hand'
    quest.position.set(0, 1.45, 0.4)
    quest.quaternion.set(-0.34, 0, 0, 0.94)
    quest.hands.right.position.set(0.1, 0.75, -0.2)
  })
  await page.waitForTimeout(800)
  await pinch(1)
  await page.waitForTimeout(600)
  check(await page.evaluate(() => Math.max(...window.__winter.world.field.raised)) === 0, 'the placing pinch also raised snow')
  await pinch(0)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/quest-placed.png` })

  // Bring the pinch point to the snow, wherever the mountain went.
  await page.evaluate(() => {
    const { world, inRoom } = window.__winter
    const { point } = world.hands[1]
    const [x, y, z] = inRoom(0, 14)
    const { position } = window.quest.hands.right
    position.set(position.x + x - point.x, position.y + y + 0.02 - point.y, position.z + z - point.z)
  })
  await page.waitForTimeout(200)
  const aimed = await page.evaluate(() => window.__winter.world.cursors[1].w === 1)
  check(aimed, `the hand never found the snow: ${await page.evaluate(() => JSON.stringify({
    hand: window.__winter.world.hands[1], snow: window.__winter.inRoom(0, 14), cursor: window.__winter.world.cursors[1],
  }))}`)
  await pinch(1)
  await page.waitForTimeout(300)
  await page.evaluate(() => { window.quest.hands.right.position.y += 0.08 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${SHOTS}/quest-raised.png` })
  const raised = await page.evaluate(() => Math.max(...window.__winter.world.field.raised))
  check(raised > 6, `lifting raised only ${raised}`)
  await page.evaluate(() => { window.quest.hands.right.connected = false })
  await page.waitForTimeout(300)
  check(await page.evaluate(() => window.__winter.world.strokes.every((stroke) => stroke.shape === null)), 'a lost hand kept hold of the snow')
  await page.evaluate(() => { window.quest.hands.right.connected = true })
  await page.evaluate(() => window.quest.activeSession?.end())
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${SHOTS}/quest-left.png` })
  check(await page.isVisible('#report'), 'no frame report after the headset run')
  await page.click('#enter')
  await page.waitForTimeout(1200)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

await Promise.all(running)
await browser.close()
await server.close()
process.exit(failed ? 1 : 0)
