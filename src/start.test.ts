import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { decodeSamples, readMeta } from './engine/decode'
import { Replay } from './engine/replay'
import type { Driver, RaceFile } from './engine/types'
import { Countdown, filmOf, LIGHTS, Rerun, type StartFilm, startKind } from './start'

const load = async (id: string) => {
  const meta = readMeta(JSON.parse(readFileSync(`public/data/${id}.json`, 'utf8')) as RaceFile)
  const raw = readFileSync(`public/data/${id}.race`)
  return new Replay(meta, await decodeSamples(meta, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer))
}
const cars = (pits: [number, number][][]) => pits.map((p) => ({ pits: p }) as Driver)

describe('startKind', () => {
  it('has lights for a normal race, also when someone starts from the pits', () => {
    expect(startKind({ neutral: [{ kind: 'sc', from: 40, to: 90 }], drivers: cars([[], [], [[0, 20]]]) })).toBe('lights')
  })
  it('knows a start behind the safety car', () => {
    expect(startKind({ neutral: [{ kind: 'sc', from: 0, to: 390 }], drivers: cars([[], []]) })).toBe('safety-car')
  })
  it('knows a start from the pit lane', () => {
    expect(startKind({ neutral: [], drivers: cars([[[0, 20]], [[0, 21]], []]) })).toBe('pit-lane')
  })
})

describe('Countdown', () => {
  /** Runs it at 60 frames a second and notes when the lights change. */
  const run = (c: Countdown) => {
    const changes: [number, number][] = []
    let before = 0
    for (let k = 1; k < 2000 && !c.done; k++) {
      c.step(1 / 60)
      if (c.getLit() !== before) changes.push([(before = c.getLit()), k / 60])
    }
    return changes
  }

  it('puts on one light a second and then puts all of them out', () => {
    const changes = run(new Countdown('lights', 0.5))
    expect(changes.map(([lit]) => lit)).toEqual([1, 2, 3, 4, 5, -1])
    for (let i = 1; i < LIGHTS; i++) expect(changes[i][1] - changes[i - 1][1]).toBeCloseTo(1, 1)
    expect(changes[5][1] - changes[4][1]).toBeCloseTo(1.4, 1)
  })

  it('holds the last light for 0.3 to 2.5 seconds', () => {
    for (const [chance, hold] of [[0, 0.3], [1, 2.5]]) {
      const [five, out] = run(new Countdown('lights', chance)).slice(-2)
      expect(out[1] - five[1]).toBeCloseTo(hold, 1)
    }
  })

  it('shows no lights behind the safety car', () => {
    expect(run(new Countdown('safety-car')).map(([lit]) => lit)).toEqual([-1])
  })

  it('does not run on while the tab was hidden', () => {
    const c = new Countdown('lights', 0)
    c.step(600)
    expect(c.done).toBe(false)
    expect(c.lit).toBe(0)
  })

  it('can be skipped, and then stays still', () => {
    const c = new Countdown('lights', 0)
    let told = 0
    c.onStep(() => told++)
    c.skip()
    c.step(0.1)
    expect([c.done, c.skipped, told]).toEqual([true, true, 1])
  })
})

describe('Rerun', () => {
  const film: StartFilm = { at: 12, bend: 0.1, shots: [{ from: 0, to: 4 }, { from: 7, to: 11 }] }
  /** Plays from the start and returns every picture shown with the time it was shown. */
  const play = (r: Rerun, until: number, speed = 1, from = 0) => {
    const seen: { at: number; t: number; shot: number }[] = []
    for (let t = from; t < until; t += speed / 60) {
      const now = r.step(t, speed)
      if (now) seen.push({ at: t, ...now })
    }
    return seen
  }

  it('shows both pieces, a little slowed, about 12 seconds in', () => {
    const seen = play(new Rerun(film), 40)
    expect(seen[0].at).toBeCloseTo(12, 1)
    expect(seen.at(-1)!.at).toBeCloseTo(22, 1)
    expect(seen.find((s) => s.shot === 1)!.t).toBeCloseTo(7, 1)
    expect(seen.every((s) => s.t < s.at)).toBe(true)
  })

  it('takes as long to watch at 2x', () => {
    const seen = play(new Rerun(film), 60, 2)
    expect((seen.at(-1)!.at - seen[0].at) / 2).toBeCloseTo(10, 1)
  })

  it('stays away after a jump, at high speed, and once closed', () => {
    const jumped = new Rerun(film)
    play(jumped, 5)
    expect(play(jumped, 40, 1, 11)).toEqual([])
    const back = new Rerun(film)
    play(back, 11)
    expect(play(back, 40)).toEqual([])
    expect(play(new Rerun(film), 40, 5)).toEqual([])
    const closed = new Rerun(film)
    expect(play(closed, 15).length).toBeGreaterThan(0)
    closed.close()
    expect(play(closed, 40, 1, 15)).toEqual([])
  })
})

describe('filmOf', () => {
  it('films the start and turn one after they have happened', async () => {
    const film = filmOf(await load('2026-barcelona'))!
    expect(film.at).toBeGreaterThanOrEqual(12)
    expect(film.at).toBeLessThan(17)
    expect(film.shots[1].to).toBeLessThan(film.at + 5)
    // The middle of turn one at Barcelona is about 800 m from the line.
    expect(film.bend * 4657).toBeGreaterThan(600)
    expect(film.bend * 4657).toBeLessThan(900)
  })

  it('leaves out a start behind the safety car', async () => {
    expect(filmOf(await load('2026-malaysian'))).toBeNull()
  })
})
