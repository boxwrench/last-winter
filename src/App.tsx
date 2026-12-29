import { Canvas } from '@react-three/fiber'
import { useXR, useXRSessionModeSupported, XR } from '@react-three/xr'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { AukOnMountain } from './auk/AukOnMountain'
import { ElderOnMountain } from './auk/ElderOnMountain'
import { Clouds } from './cold/Clouds'
import { ColdRoom } from './cold/ColdRoom'
import { FrostOnTable } from './cold/FrostOnTable'
import { IceStaff } from './hands/IceStaff'
import { HandMark } from './hands/HandMark'
import { FrostHands } from './hands/FrostHands'
import { FlowRibbons } from './room/FlowRibbons'
import { LedgeWind } from './room/LedgeWind'
import { Handles } from './room/Handles'
import { PretendRoom } from './room/PretendRoom'
import { RoomIce } from './room/RoomIce'
import { ScreenPlay } from './room/ScreenPlay'
import { Stones } from './room/Stones'
import { Mountain } from './snow/Mountain'
import { Opening } from './room/Opening'
import { type Tool, World } from './world'
import { ArPlay } from './xr/ArPlay'
import { Sounds } from './sound/Sounds'
import { Soundscape } from './sound/Soundscape'
import { Caption } from './story/Caption'
import { NAMES } from './story/names'
import type { Chapter } from './story/story'
import type { RunReport } from './xr/frameStats'
import { xrStore } from './xr/store'

function Scene({ world, sounds, onReport }: {
  readonly sounds: Sounds
  readonly world: World
  readonly onReport: (report: RunReport | null) => void
}) {
  const inHeadset = useXR((xr) => xr.session !== undefined)
  const place = useRef<THREE.Group>(null)
  useEffect(() => {
    if (!inHeadset) return
    return () => onReport(world.stats.report())
  }, [inHeadset, onReport, world])
  return (
    <>
      {!inHeadset && <PretendRoom />}
      <Soundscape world={world} sounds={sounds} place={place} />
      <ColdRoom world={world} inHeadset={inHeadset} />
      <group ref={place}>
        <Mountain world={world} />
        <AukOnMountain world={world} />
        <ElderOnMountain world={world} />
        <LedgeWind world={world} />
        <Caption world={world} />
        <FrostOnTable world={world} />
        {inHeadset && <><Stones world={world} /><Handles world={world} /></>}
      </group>
      {inHeadset ? <><FrostHands world={world} /><IceStaff world={world} /><FlowRibbons world={world} /><RoomIce world={world} /><Clouds world={world} /><ArPlay world={world} place={place} /><HandMark world={world} place={place} /></> : <ScreenPlay world={world} place={place} />}
    </>
  )
}

const TOOLS: readonly { readonly id: Tool; readonly name: string }[] = [{ id: 'raise', name: 'Raise' }, { id: 'wind', name: 'Wind' }, { id: 'frost', name: 'Frost' }]

export function App() {
  const world = useMemo(() => {
    const made = new World()
    made.isWaiting = true
    return made
  }, [])
  const [hasBegun, setHasBegun] = useState(false)
  const [chapter, setChapter] = useState<Chapter>(1)
  const sounds = useMemo(() => new Sounds(), [])
  const [tool, setTool] = useState<Tool>('raise')
  const [isMuted, setIsMuted] = useState(false)
  const [report, setReport] = useState<RunReport | null>(null)
  const [cold, setCold] = useState(world.coldTarget * 100)
  const starting = useRef(false)
  const [isStarting, setIsStarting] = useState(false)
  const [problem, setProblem] = useState('')
  const canUseAr = useXRSessionModeSupported('immersive-ar')

  /** The first press also lets the browser play sound, so the narrator's first line is heard. */
  const begin = () => {
    sounds.wake()
    world.isWaiting = false
    setHasBegun(true)
  }

  const enter = async () => {
    // Starting can take seconds while the headset asks permission. A second
    // press would be refused, and its message would hide what really happened.
    if (starting.current) return
    starting.current = true
    sounds.wake()
    setIsStarting(true)
    setProblem('')
    try {
      await xrStore.enterAR()
    } catch (error) {
      console.error('Could not start AR', error)
      await xrStore.getState().session?.end().catch(() => {})
      setProblem(`The headset would not start: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      starting.current = false
      begin()
      setIsStarting(false)
    }
  }

  return (
    <>
      <Canvas
        flat
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.05, far: 40, position: [0, 1.42, 1.35] }}
        gl={{ alpha: true, antialias: true }}
      >
        <XR store={xrStore}>
          <Scene world={world} sounds={sounds} onReport={setReport} />
        </XR>
      </Canvas>
      {!hasBegun && <Opening canUseAr={canUseAr === true} isStarting={isStarting} onEnter={enter} onBegin={begin} chapter={chapter} onChapter={(wanted) => { world.startAgain(wanted); setChapter(wanted) }} />}
      <div className="panel" inert={!hasBegun}>
        {canUseAr && hasBegun && <button id="enter" onClick={enter} disabled={isStarting}>{isStarting ? 'Starting…' : 'Put it on my table'}</button>}
        <div className="tools" role="group" aria-label="What touching the snow does">
          {TOOLS.map(({ id, name }) => (
            <button
              key={id} id={`tool-${id}`} aria-pressed={tool === id}
              onClick={() => {
                world.tool = id
                setTool(id)
              }}
            >{name}</button>
          ))}
        </div>
        <label htmlFor="cold">Cold
          <input
            id="cold" type="range" min="0" max="100" value={cold}
            onChange={(event) => {
              setCold(+event.target.value)
              world.chooseCold(+event.target.value / 100)
            }}
          />
        </label>
        <button id="again" onClick={() => world.startAgain()}>Start again</button>
        <button id="sound" aria-pressed={!isMuted} onClick={() => { sounds.mute(!isMuted); setIsMuted(!isMuted) }}>{isMuted ? 'Sound off' : 'Sound on'}</button>
        {canUseAr
          ? <p>{NAMES.mountain} appears on the table in front of you. Something glimmers in the ice: rub it. Pinch a ring to move it; pinch both to turn it, or pull them apart to make it bigger. Pinch the snow and lift to raise it. Your right hand throws {NAMES.throw}: pinch and fling. Your left calls {NAMES.storm}, the blizzard, when you reach up: pinch the clouds and pull them down. It calls {NAMES.ice}, the ice, when you let it drop. Pinched lower, it blows {NAMES.wind}, the wind. With controllers, squeeze the trigger to pinch.</p>
          : <p>Something glimmers in the ice: rub it. Then help it home: Raise lifts snow, Wind blows it away, Frost freezes water. Choose one and hold on the mountain. Drag the room to look around.</p>}
        {report && (
          <p id="report">
            Last headset run: {report.fps.toFixed(0)} frames a second, {(report.late * 100).toFixed(1)}% late, over {report.seconds.toFixed(0)} seconds.
          </p>
        )}
        {problem && <p role="alert">{problem}</p>}
      </div>
    </>
  )
}
