import * as THREE from 'three'
import { addRow } from './crowd'
import { CROWD } from './env-textures'
import type { Point } from './env-road'
import type { Builder } from './mesh'

/**
 * People side by side from one place to another, drawn with the picture of the crowd in the stands.
 * They face whoever has the first place on their left, and are `tall` metres high. `roll` picks who they are, `color` dresses them all alike.
 */
export function people(seats: Builder, a: Point, b: Point, roll: number, color?: string, tall = CROWD.tall) {
  addRow(seats, a, b, [b[0], b[1] + tall, b[2]], [a[0], a[1] + tall, a[2]], 0, Math.hypot(b[0] - a[0], b[2] - a[2]) / (tall / CROWD.tall), Math.floor(roll * 4096), { full: 0.9, ...(color && { fans: new THREE.Color(color), share: 1 }) })
}
