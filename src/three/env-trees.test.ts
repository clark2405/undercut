import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Species } from './env-places'
import { Forest, kindsOf, TREE, type Tree } from './env-trees'
import { themeOf } from './theme'

const ASKED: Species[] = ['gum', 'fig', 'cypress', 'date', 'umbrella', 'oak', 'scrub', 'bare']
const tree = (species: Species, i = 0): Tree => ({ x: i * 20, y: 0, z: 0, species, size: 1, turn: 0, tint: new THREE.Color(1, 1, 1) })

describe('kinds of trees', () => {
  it('leave the sheet of circuits as it is that ask for none of the others', () => {
    expect(kindsOf([tree('palm')])).toEqual(['broadleaf', 'conifer', 'pine', 'palm'])
    expect(kindsOf([])).toHaveLength(4)
    // Where others grow the sheet holds just what there is.
    expect(kindsOf([tree('date'), tree('gum'), tree('gum', 1)])).toEqual(['gum', 'date'])
    expect(kindsOf([tree('oak'), tree('palm')])).toEqual(['palm', 'oak'])
  })

  it.each(ASKED)('%s fits its size and costs no more than the usual ones', (species) => {
    const forest = new Forest([tree(species)], themeOf('melbourne'), new THREE.Texture(), kindsOf([tree(species)]))
    const [near, far] = forest.object.children as THREE.InstancedMesh[]
    const { geometry } = near
    // A round tree is 234 faces.
    expect(geometry.index!.count / 3).toBeLessThanOrEqual(234)
    expect(far.geometry.index!.count / 3).toBe(2)
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox!
    const { tall, wide } = TREE[species]
    expect(max.y).toBeGreaterThan(tall * 0.8)
    expect(max.y).toBeLessThan(tall * 1.12)
    expect(max.x - min.x).toBeGreaterThan(wide * 0.75)
    expect(max.x - min.x).toBeLessThan(wide * 1.15)
    for (const k of ['position', 'normal', 'uv', 'color']) expect(Array.from(geometry.getAttribute(k).array).every(Number.isFinite)).toBe(true)
    expect(Math.max(...Array.from(geometry.getAttribute('uv').array))).toBeLessThanOrEqual(1)
  })
})
