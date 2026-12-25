import * as THREE from 'three'
import { CROWD } from './env-textures'
import type { Point } from './env-road'
import type { Builder } from './mesh'

const SHIRTS = ['#ffffff', '#ffb3a6', '#ffffff', '#a5a3aa', '#ffc890', '#a8d0cc', '#ffe9a8'].map((hex) => new THREE.Color(hex))

/**
 * People side by side from one place to another, drawn with the picture of the crowd in the stands.
 * They face whoever has the first place on their left, and are `tall` metres high. `roll` picks who they are, `color` dresses them all alike.
 */
export function people(seats: Builder, a: Point, b: Point, roll: number, color?: string, tall = CROWD.tall) {
  const row = Math.floor(roll * CROWD.rows)
  const [u, wide] = [(roll * 97) % 1, Math.hypot(b[0] - a[0], b[2] - a[2]) / CROWD.metres / (tall / CROWD.tall)]
  const [v0, v1] = [1 - (row + 1) / CROWD.rows, 1 - row / CROWD.rows - 0.004]
  seats.quad(a, b, [b[0], b[1] + tall, b[2]], [a[0], a[1] + tall, a[2]], color ? new THREE.Color(color) : SHIRTS[Math.floor(roll * 991) % SHIRTS.length], [u, v0, u + wide, v0, u + wide, v1, u, v1])
}
