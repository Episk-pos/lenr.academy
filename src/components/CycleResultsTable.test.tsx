import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import type { DiscoveredCycle, CycleReaction } from '../types'
import CycleResultsTable from './CycleResultsTable'

const n = (E: string, Z: number, A: number) => ({ E, Z, A })
const step = (
  inputs: ReturnType<typeof n>[],
  outputs: ReturnType<typeof n>[]
): CycleReaction => ({ type: 'fusion', inputs, outputs, MeV: 1, isFeedback: false })

const cycle = (id: string, totalEnergy: number, reactions: CycleReaction[]): DiscoveredCycle => ({
  id,
  fuelNuclides: [n('B', 5, 10)],
  reactions,
  totalEnergy,
  feedbackRatio: 50,
  cycleDepth: reactions.length,
  abundanceScore: 50,
  stabilityScore: 50,
})

// Every step consumes fuel B-10 -> partial
const partial = cycle('partial', 30, [
  step([n('B', 5, 10), n('Ne', 10, 20)], [n('Si', 14, 30)]),
  step([n('B', 5, 10), n('Si', 14, 30)], [n('Ne', 10, 20)]),
])
// Step 2 is fed only by step 1's outputs -> has a fully-fed leg
const fedLeg = cycle('fedLeg', 10, [
  step([n('B', 5, 10), n('B', 5, 10)], [n('He', 2, 3), n('O', 8, 17)]),
  step([n('He', 2, 3), n('O', 8, 17)], [n('Ne', 10, 20)]),
])

const renderTable = () =>
  render(
    <CycleResultsTable
      cycles={[partial, fedLeg]}
      onViewCycle={vi.fn()}
      onRunSimulation={vi.fn()}
    />
  )

const rowBadges = () =>
  screen
    .getAllByRole('button', { name: /cycle/i })
    .filter((el) => el.tagName === 'TR')
    .map((row) => within(row).getByText(/Partial|Has fully-fed leg|Fully closed/).textContent)

describe('CycleResultsTable closure badge', () => {
  it('shows a closure badge on each cycle row', () => {
    renderTable()
    expect(screen.getByText('Partial')).toHaveAttribute('data-closure', 'partial')
    expect(screen.getByText('Has fully-fed leg')).toHaveAttribute('data-closure', 'hasFullyFedLeg')
  })

  it('sorts by closure type when the Closure header is clicked', () => {
    renderTable()
    // Default sort is energy desc: partial (30 MeV) first
    expect(rowBadges()).toEqual(['Partial', 'Has fully-fed leg'])
    fireEvent.click(screen.getByText('Closure'))
    expect(rowBadges()).toEqual(['Has fully-fed leg', 'Partial'])
  })
})
