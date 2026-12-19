import { describe, expect, it } from 'vitest'
import type { Election } from '~types/api'
import { buildElectionResults, resolveResultsKind } from '~utils/ballotResults'

interface Spec {
  questions?: number[]
  type?: { name: string; properties?: Record<string, unknown> } | null
  tally?: Record<string, number>
  vote?: Record<string, unknown>
  result: string[][]
  voteCount?: number
  finalResults?: boolean
}

/** One question per entry in `questions`, each with that many choices valued by position. */
const election = (spec: Spec): Election => {
  const questions = (spec.questions ?? []).map((count, q) => ({
    title: { default: `Question ${q + 1}` },
    choices: Array.from({ length: count }, (_, index) => ({ title: { default: `Choice ${index + 1}` }, value: index })),
  }))
  return {
    finalResults: spec.finalResults ?? true,
    voteCount: spec.voteCount ?? 0,
    result: spec.result,
    voteMode: spec.vote ?? {},
    tallyMode: { costExponent: 1, ...spec.tally },
    metadata:
      spec.questions === undefined
        ? undefined
        : {
            title: { default: 'Election' },
            type: spec.type === null ? undefined : (spec.type ?? { name: 'single-choice-multiquestion' }),
            questions,
          },
  } as Election
}

describe('buildElectionResults: blank ballots', () => {
  const single = { tally: { maxCount: 1, maxValue: 1 }, result: [['5', '3']], voteCount: 10, questions: [2] }

  it('counts accepted ballots that reached no choice column', () => {
    const view = buildElectionResults(election(single))
    expect(view?.raw).toBe(false)
    expect(view?.acceptedBallots).toBe(10)
    const [question] = view?.questions ?? []
    expect(question?.blankBallots).toBe(2)
    expect(question?.total).toBe(8)
    expect(question?.ballots).toBe(8)
    expect(question?.choices.map((c) => c.percent)).toEqual([62.5, 37.5])
  })

  it('reports no blank ballots when every accepted ballot was counted', () => {
    const [question] = buildElectionResults(election({ ...single, voteCount: 8 }))?.questions ?? []
    expect(question?.blankBallots).toBe(0)
  })

  it('reports no blank ballots when the row exceeds voteCount (weighted census)', () => {
    const [question] = buildElectionResults(election({ ...single, voteCount: 4 }))?.questions ?? []
    expect(question?.blankBallots).toBe(0)
  })

  it('reports no blank ballots on a running tally', () => {
    const [question] = buildElectionResults(election({ ...single, finalResults: false }))?.questions ?? []
    expect(question?.blankBallots).toBe(0)
  })

  it('counts blank ballots per question of a multi-question election', () => {
    const view = buildElectionResults(
      election({
        questions: [2, 2],
        tally: { maxCount: 2, maxValue: 1 },
        result: [
          ['4', '4'],
          ['3', '2'],
        ],
        voteCount: 9,
      })
    )
    expect(view?.questions.map((q) => q.blankBallots)).toEqual([1, 4])
  })

  it('does not count blank ballots for a budget tally', () => {
    const view = buildElectionResults(
      election({
        type: { name: 'budget-based' },
        tally: { maxCount: 3, maxValue: 0, maxTotalCost: 100 },
        result: [['30'], ['70'], ['0']],
        voteCount: 50,
      })
    )
    expect(view?.kind).toBe('budget')
    expect(view?.questions[0]?.blankBallots).toBe(0)
    expect(view?.aggregateMisconfigured).toBe(false)
  })

  it('exposes voteCount as acceptedBallots on every view', () => {
    const view = buildElectionResults(election({ questions: [2], result: [['0', '0']], voteCount: 3 }))
    expect(view?.acceptedBallots).toBe(3)
  })
})

describe('buildElectionResults: aggregate-sum misconfiguration', () => {
  // The live case: one choice valued 0, so `maxValue = 0` sums every ballot into column 0.
  const real = {
    questions: [1],
    tally: { maxCount: 1, maxValue: 0, maxTotalCost: 0, costExponent: 0 },
    vote: { costFromWeight: false, uniqueValues: false },
    result: [['0']],
    voteCount: 358,
  }

  it('flags a single-choice election tallied with maxValue 0', () => {
    const view = buildElectionResults(election(real))
    expect(view?.aggregateMisconfigured).toBe(true)
    expect(view?.raw).toBe(true)
    expect(view?.questions).toEqual([])
    expect(view?.matrix).toEqual([[0]])
    // The tally is broken, but each ballot is still a choice index.
    expect(resolveResultsKind(election(real))).toBe('single-choice')
  })

  it('flags an election without a declared type when the shape matches', () => {
    const view = buildElectionResults(
      election({ questions: [3], type: null, tally: { maxCount: 1, maxValue: 0 }, result: [['7']] })
    )
    expect(view?.aggregateMisconfigured).toBe(true)
  })

  it('flags a no-metadata election with a single summed field', () => {
    const view = buildElectionResults(election({ tally: { maxCount: 1, maxValue: 0 }, result: [['7']] }))
    expect(view?.aggregateMisconfigured).toBe(true)
    expect(view?.raw).toBe(true)
  })

  it('flags a two-question single-choice election summed into maxValue 0', () => {
    const view = buildElectionResults(
      election({
        questions: [2, 2],
        tally: { maxCount: 2, maxValue: 0 },
        result: [
          ['4', '4'],
          ['3', '2'],
        ],
        voteCount: 9,
      })
    )
    expect(view?.aggregateMisconfigured).toBe(true)
    expect(view?.raw).toBe(true)
  })

  it('still decodes the ballots of a two-question election summed into maxValue 0', () => {
    const e = election({ questions: [2, 2], tally: { maxCount: 2, maxValue: 0 }, result: [['4'], ['3']], voteCount: 9 })
    expect(resolveResultsKind(e)).toBe('single-choice')
  })

  it('does not flag a no-metadata budget shape with several fields', () => {
    const view = buildElectionResults(
      election({ tally: { maxCount: 3, maxValue: 0 }, result: [['30'], ['70'], ['0']], voteCount: 50 })
    )
    expect(view?.kind).toBe('budget')
    expect(view?.aggregateMisconfigured).toBe(false)
  })

  it('does not flag a budget-based election with maxValue 0', () => {
    const view = buildElectionResults(
      election({
        questions: [6],
        type: { name: 'budget-based', properties: { maxBudget: 100 } },
        tally: { maxCount: 6, maxValue: 0, maxTotalCost: 100 },
        result: [['10'], ['20'], ['0'], ['0'], ['0'], ['0']],
        voteCount: 3,
      })
    )
    expect(view?.aggregateMisconfigured).toBe(false)
    expect(view?.kind).toBe('budget')
    expect(view?.raw).toBe(false)
  })

  it('does not flag when maxTotalCost is set', () => {
    const view = buildElectionResults(election({ ...real, tally: { ...real.tally, maxTotalCost: 10 } }))
    expect(view?.aggregateMisconfigured).toBe(false)
  })

  it('does not flag when the cost comes from the census weight', () => {
    const view = buildElectionResults(election({ ...real, vote: { ...real.vote, costFromWeight: true } }))
    expect(view?.aggregateMisconfigured).toBe(false)
  })

  it('does not flag a quadratic cost exponent', () => {
    const view = buildElectionResults(election({ ...real, tally: { ...real.tally, costExponent: 2 } }))
    expect(view?.aggregateMisconfigured).toBe(false)
  })

  it('does not flag a normal single-choice election', () => {
    const view = buildElectionResults(
      election({ questions: [2], tally: { maxCount: 1, maxValue: 1 }, result: [['5', '3']], voteCount: 10 })
    )
    expect(view?.aggregateMisconfigured).toBe(false)
  })
})
