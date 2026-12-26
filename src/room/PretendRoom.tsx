/** A warm living room for ordinary screens. In the headset your real room takes its place. */
export function PretendRoom() {
  return (
    <group>
      <ambientLight intensity={1.1} color="#ffdcb8" />
      <pointLight position={[1.5, 1.75, -1.3]} intensity={5} color="#ffc27a" />
      {([
        [[0, 0, 0], [7, 0.02, 7], '#6d4630'],
        [[0, 1.4, -2.4], [7, 2.8, 0.05], '#c99a70'],
        [[-3.4, 1.4, 0], [0.05, 2.8, 7], '#bd8e66'],
        [[3.4, 1.4, 0], [0.05, 2.8, 7], '#bd8e66'],
        [[0, 0.72, 0], [1.7, 0.06, 1.35], '#94592f'],
        [[-0.75, 0.35, -0.55], [0.07, 0.7, 0.07], '#6e4022'],
        [[0.75, 0.35, -0.55], [0.07, 0.7, 0.07], '#6e4022'],
        [[-0.75, 0.35, 0.55], [0.07, 0.7, 0.07], '#6e4022'],
        [[0.75, 0.35, 0.55], [0.07, 0.7, 0.07], '#6e4022'],
        [[-0.4, 0.3, -1.85], [2.1, 0.5, 0.8], '#8c4335'],
        [[-0.4, 0.75, -2.15], [2.1, 0.7, 0.25], '#7d3a2e'],
        [[-1.5, 1.75, -2.36], [0.95, 0.95, 0.04], '#ead9bd'],
        [[-1.5, 1.75, -2.33], [0.84, 0.84, 0.03], '#6d8fa3'],
        [[1.5, 0.8, -1.7], [0.04, 1.6, 0.04], '#4b3021'],
      ] as const).map(([position, size, color], i) => (
        <mesh key={i} position={position} renderOrder={-10}>
          <boxGeometry args={[...size]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      <mesh position={[1.5, 1.7, -1.7]} renderOrder={-10}>
        <cylinderGeometry args={[0.16, 0.26, 0.32, 24, 1, true]} />
        <meshBasicMaterial color="#ffe0a3" side={2} />
      </mesh>
    </group>
  )
}
