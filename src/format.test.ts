import { describe, expect, it } from 'vitest'
import { pitText } from './format'

describe('pitText', () => {
  const at = { phase: 'stopped', stationary: 2.4, from: 'M', to: 'H' } as const

  it('says what the car is doing', () => {
    expect(pitText({ ...at, phase: 'entering', stationary: null })).toBe('Coming into the pits')
    expect(pitText(at)).toBe('Stopped 2.4 s')
    expect(pitText({ ...at, phase: 'through', stationary: null })).toBe('Driving through the pits')
  })

  it('names the new tyres on the way out, if they are known', () => {
    expect(pitText({ ...at, phase: 'leaving', stationary: null })).toBe('Now on hard tyres')
    expect(pitText({ ...at, phase: 'leaving', stationary: null, to: 'M' })).toBe('New set of medium tyres')
    expect(pitText({ ...at, phase: 'leaving', stationary: null, to: '?' })).toBe('Leaving the pits')
  })
})
