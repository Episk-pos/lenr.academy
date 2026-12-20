import { describe, it, expect } from 'vitest'
import type { CycleReaction } from '../types'
import { classifyCycleClosure } from './cycleClosure'

const n = (E: string, Z: number, A: number) => ({ E, Z, A })

// 6-step Boron cycle (fuel 10B, catalyst 20Ne) as emitted by discoverCycles
// against parkhomov.db with default parameters.
const boronCycle: CycleReaction[] = [
  { type: 'fusion', inputs: [n('B', 5, 10), n('B', 5, 10)], outputs: [n('Ne', 10, 20)], MeV: 31.1454, isFeedback: true },
  { type: 'fusion', inputs: [n('B', 5, 10), n('Ne', 10, 20)], outputs: [n('Si', 14, 30)], MeV: 29.453845, isFeedback: false },
  { type: 'fusion', inputs: [n('B', 5, 10), n('Si', 14, 30)], outputs: [n('Ar', 18, 40)], MeV: 22.650213, isFeedback: false },
  { type: 'fusion', inputs: [n('B', 5, 10), n('Ar', 18, 40)], outputs: [n('Ti', 22, 50)], MeV: 28.441311, isFeedback: false },
  { type: 'twotwo', inputs: [n('B', 5, 10), n('B', 5, 10)], outputs: [n('He', 2, 3), n('O', 8, 17)], MeV: 9.98, isFeedback: false },
  { type: 'fusion', inputs: [n('He', 2, 3), n('O', 8, 17)], outputs: [n('Ne', 10, 20)], MeV: 21.1654, isFeedback: true },
]

const step = (
  inputs: ReturnType<typeof n>[],
  outputs: ReturnType<typeof n>[]
): CycleReaction => ({ type: 'twotwo', inputs, outputs, MeV: 1, isFeedback: false })

describe('classifyCycleClosure', () => {
  it('classifies the 6-step Boron cycle as having one fully-fed leg (step 6)', () => {
    const { steps, type } = classifyCycleClosure(boronCycle)
    expect(steps).toEqual([
      'externallyFed',
      'externallyFed',
      'externallyFed',
      'externallyFed',
      'externallyFed',
      'fullyFed',
    ])
    expect(type).toBe('hasFullyFedLeg')
  })

  it('returns partial when every step needs an external input', () => {
    const { steps, type } = classifyCycleClosure([
      step([n('B', 5, 10), n('Ne', 10, 20)], [n('Si', 14, 30)]),
      step([n('Li', 3, 6), n('Si', 14, 30)], [n('Ne', 10, 20), n('He', 2, 4)]),
    ])
    // Step 1 consumes fuel B-10; step 2 consumes fuel Li-6.
    expect(steps).toEqual(['externallyFed', 'externallyFed'])
    expect(type).toBe('partial')
  })

  it('marks a step catalytically closed when every input is regenerated later', () => {
    const { steps, type } = classifyCycleClosure([
      step([n('Ne', 10, 20)], [n('O', 8, 16), n('He', 2, 4)]),
      step([n('O', 8, 16), n('He', 2, 4)], [n('Ne', 10, 20)]),
    ])
    expect(steps).toEqual(['catalyticallyClosed', 'fullyFed'])
    expect(type).toBe('fullyClosed')
  })

  it('treats a mix of earlier-produced and later-regenerated inputs as fully fed', () => {
    const { steps } = classifyCycleClosure([
      step([n('B', 5, 10)], [n('He', 2, 4)]),
      step([n('He', 2, 4), n('C', 6, 12)], [n('O', 8, 16)]),
      step([n('O', 8, 16)], [n('C', 6, 12)]),
    ])
    expect(steps).toEqual(['externallyFed', 'fullyFed', 'fullyFed'])
  })

  it('does not count a nuclide produced only by the same step as feeding it', () => {
    const { steps } = classifyCycleClosure([
      step([n('Ni', 28, 58), n('H', 1, 1)], [n('Ni', 28, 58), n('D', 1, 2)]),
    ])
    expect(steps).toEqual(['externallyFed'])
  })

  it('returns partial for an empty cycle', () => {
    expect(classifyCycleClosure([])).toEqual({ steps: [], type: 'partial' })
  })
})
