/**
 * Plays the game in a real browser, on a screen and in a pretend Quest, and
 * fails on any page or shader error. It cannot say how it feels, or how fast a
 * real Quest runs it.
 *
 * The checks share nothing, so they run side by side. Name some to run only those:
 *   npm run test:browser -- screen quest
 * With BUILT=1 they play the finished files in dist, as they will be published.
 */
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer, preview } from 'vite'

const SHOTS = 'tests/browser/shots'
const check = (ok, message) => { if (!ok) throw new Error(message) }

await mkdir(SHOTS, { recursive: true })
const port = { port: 5199, strictPort: true, host: '127.0.0.1' }
const server = process.env.BUILT ? await preview({ preview: port }) : await createServer({ server: port })
if (!process.env.BUILT) await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist'],
})
let failed = false
const only = process.argv.slice(2)
const running = []

async function open(query, size, chapter = 1) {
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
  const shot = query === 'quest' ? 'opening-quest' : size.width < 500 ? 'opening-phone' : 'opening'
  await page.waitForFunction(async () => (await fetch('hero.jpg')).ok)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${SHOTS}/${shot}.png` })
  check(await page.evaluate(() => window.__winter.world.story.since) === 0, 'the story began before anyone was ready')
  if (chapter === 2) await page.click('#chapter-2')
  if (query !== 'quest') await page.click('#begin')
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

/** Enters the pretend Quest, ready to play, with ways to move its right hand. */
async function enterQuest() {
  const { page, errors } = await open('quest', { width: 1200, height: 800 })
  // An impatient second press must not ask for a second session.
  await page.evaluate(() => {
    const button = document.querySelector('#enter')
    button.click()
    button.click()
  })
  await page.waitForTimeout(1500)
  check(!(await page.isVisible('[role=alert]')), `pressing twice: ${await page.textContent('[role=alert]').catch(() => '')}`)
  const pinch = (value) => page.evaluate((v) => window.quest.hands.right.updatePinchValue(v), value)
  /** Puts the right pinch point at a spot given in mountain units. */
  const reach = async (x, y, z) => {
    await page.evaluate(([x, y, z]) => {
      const { world, place } = window.__winter
      const { point } = world.hands[1]
      const [tx, ty, tz] = place(x, y, z)
      const { position } = window.quest.hands.right
      position.set(position.x + tx - point.x, position.y + ty - point.y, position.z + tz - point.z)
    }, [x, y, z])
    await page.waitForTimeout(150)
  }
  await page.evaluate(() => {
    const { quest } = window
    quest.primaryInputMode = 'hand'
    quest.position.set(0, 1.45, 0.4)
    quest.quaternion.set(-0.34, 0, 0, 0.94)
  })
  await page.waitForTimeout(2600)
  return { page, errors, pinch, reach }
}

run('quest: pretend headset: appears, carry it, raise with a bare hand, lose the hand, leave, return', async () => {
  const { page, errors, pinch, reach } = await enterQuest()
  // It appears by itself, with no pinch needed, even though no table is found here.
  const middle = () => page.evaluate(() => window.__winter.place(0, 0, 0))
  const first = await middle()
  check(first[1] > 0.5 && first[1] < 0.9, `the mountain appeared at height ${first[1]}`)

  // Take hold of the right ring and carry it.
  await reach(47, 8, 64)
  check(await page.evaluate(() => window.__winter.world.handleGlow[1]) === 1, 'the ring did not light up for a near hand')
  await pinch(1)
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${SHOTS}/quest-carry.png` })
  const held = await middle()
  await page.evaluate(() => {
    const { position } = window.quest.hands.right
    position.set(position.x + 0.2, position.y - 0.1, position.z + 0.1)
  })
  await page.waitForTimeout(200)
  await pinch(0)
  await page.waitForTimeout(200)
  const after = await middle()
  const moved = after.map((value, i) => value - held[i])
  check(Math.hypot(moved[0] - 0.2, moved[1] + 0.1, moved[2] - 0.1) < 0.03, `carrying by 0.2, -0.1, 0.1 moved it ${moved.map((m) => m.toFixed(3))}`)
  check(await page.evaluate(() => Math.max(...window.__winter.world.field.raised)) === 0, 'carrying also raised snow')
  await page.screenshot({ path: `${SHOTS}/quest-placed.png` })

  // Both rings, drawn apart: it grows.
  const across = () => page.evaluate(() => { const { place } = window.__winter; const [a, , b] = place(-10, 0, 0); const [c, , d] = place(10, 0, 0); return Math.hypot(c - a, d - b) / 20 * 120 })
  const width = await across()
  await page.evaluate(() => {
    const { world, place } = window.__winter
    world.hands.forEach(({ point }, i) => {
      const [x, y, z] = place(i ? 47 : -47, 8, 64)
      const { position } = i ? window.quest.hands.right : window.quest.hands.left
      position.set(position.x + x - point.x, position.y + y - point.y, position.z + z - point.z)
    })
  })
  await page.waitForTimeout(200)
  await page.evaluate(() => { window.quest.hands.left.updatePinchValue(1); window.quest.hands.right.updatePinchValue(1) })
  await page.waitForTimeout(200)
  const pull = (by) => page.evaluate((by) => { window.quest.hands.left.position.x -= by; window.quest.hands.right.position.x += by }, by)
  await pull(0.1)
  await page.waitForTimeout(250)
  const grown = await across()
  check(grown > width * 1.15, `drawing the rings apart took it from ${width} to ${grown} m`)
  await page.screenshot({ path: `${SHOTS}/quest-grown.png` })
  await pull(-0.1)
  await page.waitForTimeout(250)
  await page.evaluate(() => { window.quest.hands.left.updatePinchValue(0); window.quest.hands.right.updatePinchValue(0) })
  await page.waitForTimeout(250)
  check(Math.abs(await across() - width) < 0.03, 'drawing them together did not bring it back')
  await page.evaluate(() => window.quest.hands.left.position.set(-0.5, 1, 0.3))
  after.splice(0, 3, ...await middle())

  // Brushing past Hingað does nothing; resting on it calls the mountain back, in sight all the while.
  await reach(25, 1, 68)
  await page.waitForTimeout(200)
  await reach(60, 60, 60)
  await page.waitForTimeout(300)
  const stayed = await middle()
  check(Math.hypot(...stayed.map((value, i) => value - after[i])) < 0.02, 'brushing a stone moved the mountain')
  await page.evaluate(() => {
    const { world, place } = window.__winter
    const { tip } = world.hands[1]
    const [x, y, z] = place(25, 1, 68)
    const { position } = window.quest.hands.right
    position.set(position.x + x - tip.x, position.y + y - tip.y, position.z + z - tip.z)
  })
  await page.waitForTimeout(3900)
  const back = await middle()
  check(Math.hypot(...back.map((value, i) => value - after[i])) > 0.05, 'resting on the stone did not call the mountain back')

  await reach(0, await page.evaluate(() => window.__winter.world.field.getHeight(0, 14)) + 3, 14)
  const aimed = await page.evaluate(() => window.__winter.world.cursors[1].w === 1)
  check(aimed, `the hand never found the snow: ${await page.evaluate(() => JSON.stringify({
    hand: window.__winter.world.hands[1], snow: window.__winter.place(0, 0, 14), cursor: window.__winter.world.cursors[1],
  }))}`)
  await pinch(1)
  await page.waitForTimeout(300)
  await page.evaluate(() => { window.quest.hands.right.position.y += 0.08 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${SHOTS}/quest-raised.png` })
  const raised = await page.evaluate(() => Math.max(...window.__winter.world.field.raised))
  check(raised > 6, `lifting raised only ${raised}`)
  await pinch(0)
  await page.waitForTimeout(150)

  await page.evaluate(() => { window.quest.hands.right.connected = false })
  await page.waitForTimeout(300)
  check(await page.evaluate(() => window.__winter.world.strokes.every((stroke) => stroke.shape === null)), 'a lost hand kept hold of the snow')
  await page.evaluate(() => { window.quest.hands.right.connected = true })
  await page.evaluate(() => window.quest.activeSession?.end())
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${SHOTS}/quest-left.png` })
  check(await page.evaluate(() => window.__winterSounds.ready.size) === 16, 'some sounds did not load')
  check(await page.isVisible('#report'), 'no frame report after the headset run')
  await page.click('#enter')
  await page.waitForTimeout(1200)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('room: pretend headset: a throw frosts a wall that is not known', async () => {
  const { page, errors, pinch, reach } = await enterQuest()
  // No wall is known here, so a throw must land on a stand-in.
  const glide = (by, seconds, letGo) => page.evaluate(([by, seconds, letGo]) => new Promise((done) => {
    const { right } = window.quest.hands
    const from = [right.position.x, right.position.y, right.position.z]
    const start = performance.now()
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / 1000 / seconds)
      right.position.set(from[0] + by[0] * t, from[1] + by[1] * t, from[2] + by[2] * t)
      if (t === 1 && letGo) right.updatePinchValue(0)
      if (t < 1) setTimeout(step, 8)
      else done()
    }
    step()
  }), [by, seconds, letGo])
  const snowBefore = await page.evaluate(() => Math.max(...window.__winter.world.field.raised))
  await page.evaluate(() => window.quest.quaternion.set(-0.3, -0.3, -0.1, 0.9).normalize())
  await reach(105, 60, 0)
  await pinch(1)
  await page.waitForTimeout(150)
  await glide([0, 0.06, -0.45], 0.2, true)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/quest-frost.png` })
  check(await page.evaluate(() => window.__winter.world.power.frosts.length) === 1, 'a throw left no frost')
  check(await page.evaluate(() => Math.abs(window.__winter.world.power.frosts[0].normal.y)) < 0.1, 'the throw missed the stand-in wall')
  /** Moves the pretend head to look at a spot from an offset. */
  const lookAt = (spot, from) => page.evaluate(([spot, from]) => {
    const [x, y, z] = from
    const yaw = Math.atan2(x, z)
    const pitch = -Math.atan2(y, Math.hypot(x, z))
    const { position, quaternion } = window.quest
    position.set(spot[0] + x, spot[1] + y, spot[2] + z)
    quaternion.set(Math.sin(pitch / 2) * Math.cos(yaw / 2), Math.cos(pitch / 2) * Math.sin(yaw / 2), -Math.sin(pitch / 2) * Math.sin(yaw / 2), Math.cos(pitch / 2) * Math.cos(yaw / 2))
  }, [spot, from])
  await lookAt(await page.evaluate(() => window.__winter.world.power.frosts[0].at.toArray()), [0.5, 0.2, 1.6])
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/room-frost.png` })
  await lookAt(await page.evaluate(() => window.__winter.world.hands[1].point.toArray()), [0.02, 0.16, 0.2])
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${SHOTS}/room-hand.png` })
  await pinch(1)
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${SHOTS}/room-hand-cold.png` })
  check(await page.evaluate(() => Math.max(...window.__winter.world.field.raised)) <= snowBefore, 'powers in the room also raised snow')
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('storm: pretend headset: a raised left hand calls a blizzard, a pinch blows frost', async () => {
  const { page, errors } = await enterQuest()
  const left = (x, y, z) => page.evaluate(([x, y, z]) => {
    const { quest } = window
    quest.hands.left.position.set(quest.position.x + x, quest.position.y + y, quest.position.z + z)
  }, [x, y, z])
  // The pretend left hand starts out raised.
  await left(-0.2, -0.3, -0.4)
  await page.waitForTimeout(150)
  await page.evaluate(() => window.__winter.world.storm.calm())
  await page.waitForTimeout(600)
  check(await page.evaluate(() => window.__winter.world.storm.strength) === 0, 'a lowered hand called a storm')
  await left(-0.15, 0.2, -0.45)
  await page.evaluate(() => window.quest.quaternion.set(0.12, 0, 0, 0.99).normalize())
  await page.waitForTimeout(4000)
  check(await page.evaluate(() => window.__winter.world.storm.strength) > 0.9, 'a raised hand called no storm')
  await page.screenshot({ path: `${SHOTS}/storm-raised.png` })
  // Pinch the clouds and pull them down: the storm breaks, and no wind blows from the hand.
  await page.evaluate(() => window.quest.hands.left.updatePinchValue(1))
  await page.waitForTimeout(150)
  await left(-0.15, 0.03, -0.45)
  await page.waitForTimeout(260)
  await left(-0.15, -0.16, -0.45)
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${SHOTS}/storm-pull.png` })
  const sky = await page.evaluate(() => { const { sky } = window.__winter.world.storm; return { held: sky.isHeld, burst: sky.burst, wind: window.__winter.world.power.isHolding(0) } })
  check(sky.held && sky.burst > 0 && !sky.wind, `pulling the sky down did not break it: ${JSON.stringify(sky)}`)
  await page.evaluate(() => window.quest.hands.left.updatePinchValue(0))
  await page.waitForTimeout(150)
  await left(-0.25, -0.15, -0.45)
  await page.evaluate(() => {
    window.quest.quaternion.set(-0.12, 0, 0, 0.99).normalize()
    window.quest.hands.left.updatePinchValue(1)
  })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/storm-blow.png` })
  await page.evaluate(() => { window.quest.position.x -= 0.9; window.quest.quaternion.set(-0.12, -0.35, -0.04, 0.93).normalize() })
  await page.waitForTimeout(100)
  await page.screenshot({ path: `${SHOTS}/storm-side.png` })
  await page.evaluate(() => { window.quest.position.x += 0.9 })
  check(await page.evaluate(() => window.__winter.world.power.frosts.length) > 0, 'blowing left no frost')
  await page.evaluate(() => window.quest.hands.left.updatePinchValue(0))
  await page.waitForTimeout(200)
  await left(-0.3, -0.95, -0.2)
  await page.waitForTimeout(2300)
  await page.screenshot({ path: `${SHOTS}/storm-ice.png` })
  await page.evaluate(() => {
    const { at } = window.__winter.world.power.spires[7]
    window.quest.position.set(at.x, 0.75, at.z + 1)
    window.quest.quaternion.set(-0.1, 0, 0, 0.99).normalize()
  })
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${SHOTS}/storm-ice-close.png` })
  const ice = await page.evaluate(() => window.__winter.world.power.spires.length)
  check(ice > 15, `dropping the hand raised only ${ice} spires`)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

/** On a screen: where a spot on the mountain, in its own units, is drawn. */
const spotOn = (page, x, z) => page.evaluate(([x, z]) => {
  const { world, place } = window.__winter
  const p = place(x, world.field.getHeight(x, z), z)
  // The screen camera's own place and aim, from ScreenPlay.tsx.
  const eye = [0, 1.42, 1.35]
  const aim = Math.atan2(1.42 - 0.9, 1.35)
  const [dx, dy, dz] = p.map((value, i) => value - eye[i])
  const ahead = -dz * Math.cos(aim) - dy * Math.sin(aim)
  const up = dy * Math.cos(aim) - dz * Math.sin(aim)
  const canvas = document.querySelector('canvas').getBoundingClientRect()
  const scale = canvas.height / 2 / Math.tan(Math.PI / 8)
  return [canvas.left + canvas.width / 2 + (dx / ahead) * scale, canvas.top + canvas.height / 2 - (up / ahead) * scale]
}, [x, z])
const stageOf = (page) => page.evaluate(() => window.__winter.world.story.stage)
const waitFor = (page, stage, seconds) => page.waitForFunction((stage) => window.__winter.world.story.stage === stage, stage, { timeout: seconds * 1000 })
  .catch(async () => { throw new Error(`the story stayed at ${await stageOf(page)} and never reached ${stage}: ${await page.evaluate(() => JSON.stringify({ x: window.__winter.world.mind.x, z: window.__winter.world.mind.z, mood: window.__winter.world.mind.mood }))}`) })

run('way: on a screen: snow fills the crack, wind clears the drift', async () => {
  const { page, errors } = await open('', { width: 1200, height: 800 })
  await page.evaluate(() => { const { story } = window.__winter.world; story.thaw = 1; story.stage = 'gap'; story.since = 0 })
  await page.waitForTimeout(3200)
  await page.screenshot({ path: `${SHOTS}/way-crack.png` })
  check(await stageOf(page) === 'gap', 'the bird crossed the open crack')
  await page.mouse.move(...await spotOn(page, -15, 27))
  await page.mouse.down()
  await page.waitForTimeout(1400)
  await page.mouse.up()
  await page.mouse.move(60, 60)
  await waitFor(page, 'drift', 9)
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${SHOTS}/way-drift.png` })
  check(await stageOf(page) === 'drift', 'the bird waded the drift')
  await page.click('#tool-wind')
  await page.mouse.move(...await spotOn(page, 8, 27))
  await page.mouse.down()
  for (let i = 0; i < 8; i += 1) {
    await page.mouse.move(...await spotOn(page, 8 + (i % 2) * 3, 28 - (i % 4) * 2))
    await page.waitForTimeout(420)
  }
  await page.mouse.up()
  await page.mouse.move(60, 60)
  await waitFor(page, 'water', 14)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('thaw: on a screen: frost bridges the sea, a hand shelters the bird, spring comes', async () => {
  const { page, errors } = await open('', { width: 1200, height: 800 })
  await page.evaluate(() => {
    const { world } = window.__winter
    Object.assign(world.story, { thaw: 1, stage: 'water', since: 0 })
    Object.assign(world.mind, { x: 25, z: 36 })
  })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/way-water.png` })
  check(await stageOf(page) === 'water', 'the bird swam before its time')
  await page.click('#tool-frost')
  for (const [x, z] of [[17, 40], [5, 43]]) {
    await page.mouse.move(...await spotOn(page, x, z))
    await page.mouse.down()
    await page.waitForTimeout(120)
    await page.mouse.up()
    await page.waitForTimeout(200)
  }
  await page.mouse.move(60, 60)
  await waitFor(page, 'shelter', 10)
  await page.waitForTimeout(2600)
  await page.screenshot({ path: `${SHOTS}/way-storm.png` })
  await page.mouse.move(...await spotOn(page, 5, 45))
  await waitFor(page, 'home', 12)
  await page.mouse.move(60, 60)
  await page.waitForTimeout(6000)
  await page.screenshot({ path: `${SHOTS}/way-thaw.png` })
  await page.evaluate(() => { window.__winter.world.story.spring = 0.97 })
  await page.waitForTimeout(2600)
  await page.screenshot({ path: `${SHOTS}/way-spring.png` })
  const end = await page.evaluate(() => { const { world } = window.__winter; return { cold: world.coldTarget, swims: world.mind.swimming } })
  check(end.cold === 0 && end.swims, `spring did not come: ${JSON.stringify(end)}`)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('skeggi: on a screen: up from the sea, out of the ice, and out of the wind', async () => {
  const { page, errors } = await open('', { width: 1200, height: 800 }, 2)
  const shot = (name) => page.screenshot({ path: `${SHOTS}/skeggi-${name}.png` })
  check(await stageOf(page) === 'floe', 'chapter two did not begin')
  await page.waitForTimeout(2600)
  await shot('floe')
  await waitFor(page, 'scowl', 16)
  await page.waitForTimeout(700)
  const [x, y] = await spotOn(page, 28, 30)
  await page.mouse.move(x, y)
  await shot('scowl')
  for (let i = 0; i < 60 && await stageOf(page) === 'scowl'; i += 1) await page.mouse.move(x + (i % 2 ? 26 : -26), y - (i % 3) * 8, { steps: 5 })
  await waitFor(page, 'grump', 1)
  await page.mouse.move(60, 60)
  await page.waitForTimeout(1500)
  await shot('grump')
  await waitFor(page, 'sulk', 20)
  await page.waitForTimeout(3500)
  await shot('sulk')
  await page.mouse.move(...await spotOn(page, 36.5, 27))
  await page.mouse.down()
  await page.waitForTimeout(1200)
  await page.mouse.up()
  await page.mouse.move(60, 60)
  await waitFor(page, 'room', 9)
  await page.waitForTimeout(3000)
  await shot('room')
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('stroll: on a screen: Skeggi walks unseen, is caught once, leans on a hand, and thaws', async () => {
  const { page, errors } = await open('', { width: 1200, height: 800 }, 2)
  const shot = (name) => page.screenshot({ path: `${SHOTS}/skeggi-${name}.png` })
  await page.evaluate(() => {
    const { world } = window.__winter
    Object.assign(world.story, { stage: 'stroll', since: 0, spring: 0, elderThaw: 1 })
    Object.assign(world.elder, { x: 28, z: 30 })
    Object.assign(world.mind, { x: 17, z: 30 })
  })
  await page.waitForTimeout(3000)
  const at = await page.evaluate(() => [window.__winter.world.elder.x, window.__winter.world.elder.z])
  check(at[0] < 27, `nobody was looking, and it stayed at ${at}`)
  await page.mouse.move(...await spotOn(page, ...at))
  await page.waitForTimeout(700)
  await shot('caught')
  check(await page.evaluate(() => window.__winter.world.elder.caught) === 1, 'it did not mind being seen')
  await page.mouse.move(60, 60)
  await waitFor(page, 'lean', 16)
  await page.waitForTimeout(2500)
  await page.mouse.move(...await spotOn(page, 9, 30))
  await page.waitForTimeout(1800)
  await shot('lean')
  await waitFor(page, 'both', 12)
  await page.mouse.move(60, 60)
  await page.evaluate(() => { Object.assign(window.__winter.world.story, { stage: 'beard', since: 0, spring: 0.9 }) })
  await page.waitForTimeout(3500)
  await shot('beard')
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('auk: pretend headset with controllers: the bird comes to a patient hand, flinches from a fast one', async () => {
  const { page, errors } = await enterQuest()
  await page.evaluate(() => {
    const { quest, __winter: { world } } = window
    quest.primaryInputMode = 'controller'
    world.storm.calm()
    // Out of sight, or it would count as raised once the head bends down to the bird.
    quest.controllers.left.connected = false
  })
  await page.waitForTimeout(300)
  /** Holds the right controller's tip beside the bird. */
  const beside = (dx, dy, dz) => page.evaluate(([dx, dy, dz]) => {
    const { world, place } = window.__winter
    const { mind, field } = world
    const [x, y, z] = place(mind.x + dx, field.getHeight(mind.x, mind.z) + dy, mind.z + dz)
    const { position } = window.quest.controllers.right
    const { point } = world.hands[1]
    position.set(position.x + x - point.x, position.y + y - point.y, position.z + z - point.z)
  }, [dx, dy, dz])
  await beside(30, 30, 30)
  // Rub the ice until the bird is free.
  await page.waitForTimeout(300)
  check(await page.evaluate(() => window.__winter.world.story.isFrozen), 'the bird was free before anyone rubbed the ice')
  const closeUp = () => page.evaluate(() => {
    const { world, place } = window.__winter
    const [x, y, z] = place(world.mind.x, world.field.getHeight(world.mind.x, world.mind.z) + 5, world.mind.z)
    window.quest.position.set(x + 0.02, y + 0.06, z + 0.2)
    window.quest.quaternion.set(-0.17, 0, 0, 0.985).normalize()
  })
  const far = await page.evaluate(() => [...window.quest.position.toArray?.() ?? [window.quest.position.x, window.quest.position.y, window.quest.position.z]])
  await closeUp()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/story-ice.png` })
  for (let i = 0; i < 60; i += 1) {
    await beside(i % 2 ? 5 : -5, 5, 5)
    await page.waitForTimeout(25)
    if (i === 30) await page.screenshot({ path: `${SHOTS}/story-rub.png` })
    if (!(await page.evaluate(() => window.__winter.world.story.isFrozen))) break
  }
  check(await page.evaluate(() => window.__winter.world.story.stage) === 'waking', 'rubbing did not free the bird')
  await beside(30, 30, 30)
  await page.evaluate(([x, y, z]) => window.quest.position.set(x, y, z), far)
  await page.waitForTimeout(1800)
  await page.screenshot({ path: `${SHOTS}/story-waking.png` })
  await page.waitForTimeout(400)
  const [x, y, z] = await page.evaluate(() => {
    const { world, place } = window.__winter
    return place(world.mind.x, world.field.getHeight(world.mind.x, world.mind.z) + 5, world.mind.z)
  })
  await page.evaluate(([x, y, z]) => {
    window.quest.position.set(x + 0.02, y + 0.06, z + 0.17)
    window.quest.quaternion.set(-0.17, 0, 0, 0.985).normalize()
  }, [x, y, z])
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${SHOTS}/auk-first.png` })
  // It startles as the hand arrives, then learns to trust it.
  await beside(8, 6, 3)
  await page.waitForTimeout(3300)
  await page.screenshot({ path: `${SHOTS}/auk-hand.png` })
  const mood = () => page.evaluate(() => window.__winter.world.mind.mood)
  check(await mood() === 'joyful', `beside a still hand it was ${await mood()}`)
  await beside(20, 12, 10)
  await page.waitForTimeout(60)
  check(await mood() === 'scared', `at a fast hand it was ${await mood()}`)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

run('ice: pretend headset: wind strips snow, a throw freezes the sea, both copies agree', async () => {
  const { page, errors } = await enterQuest()
  await page.evaluate(() => {
    const { world, place } = window.__winter
    world.storm.calm()
    window.quest.hands.left.position.set(-0.5, 1, 0.3)
    const [x, y, z] = place(0, 0, 0)
    window.quest.position.set(x, y + 0.62, z + 0.85)
    window.quest.quaternion.set(-0.3, 0, 0, 0.95).normalize()
    world.shapes.add({ x: 24, z: 16, heading: 0, length: 0, width: 14, height: 11, age: 0 })
    world.shapes.add({ x: -26, z: 24, heading: 0, length: 0, width: 14, height: 11, age: 0 })
  })
  await page.waitForTimeout(800)
  await page.evaluate(() => {
    const { world } = window.__winter
    world.touches.freeze(0, 42)
    world.touches.freeze(-26, 24)
    const start = performance.now()
    let last = start
    // The page itself sleeps in a headset, so its own clock is used.
    const timer = setInterval(() => {
      const now = performance.now()
      world.touches.blow(24, 16, (now - last) / 1000)
      last = now
      if (now - start > 2600) clearInterval(timer)
    }, 14)
  })
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${SHOTS}/mountain-ice.png` })
  await page.evaluate(() => {
    const [x, y, z] = window.__winter.place(0, 5, 25)
    window.quest.position.set(x, y + 0.24, z + 0.36)
    window.quest.quaternion.set(-0.28, 0, 0, 0.96).normalize()
  })
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${SHOTS}/mountain-close.png` })
  const found = await page.evaluate(() => {
    const { world, drawn } = window.__winter
    let worst = 0
    for (let x = -40; x <= 40; x += 4) for (let z = 0; z <= 44; z += 4) worst = Math.max(worst, Math.abs(world.field.getOffset(x, z) - drawn(x, z)))
    return { worst, blown: world.field.getOffset(24, 16), held: world.field.getOffset(-26, 24), sea: world.isWater(0, 42) }
  })
  check(found.blown < 1, `wind left ${found.blown} of the hill`)
  check(found.held > 7, `frozen snow fell to ${found.held}`)
  check(!found.sea, 'the sea did not freeze')
  check(found.worst < 1, `drawn and walked snow differ by ${found.worst}`)
  check(errors.length === 0, errors.join('\n'))
  await page.close()
})

await Promise.all(running)
await browser.close()
await server.close()
process.exit(failed ? 1 : 0)
