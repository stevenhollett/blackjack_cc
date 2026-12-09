import { describe, expect, it } from 'vitest';
import {
  getChartHighlightTarget,
  getEffectiveCharts,
  getInsuranceAdvice,
  getOptimalDecision,
} from '../strategy';
import { Card, DEFAULT_TABLE_RULES } from '../types';

const c = (rank: Card['rank'], suit: Card['suit'] = 'spades', id = `${rank}-${suit}`): Card => ({
  id,
  rank,
  suit,
});

describe('strategy', () => {
  it('follows core multi-deck Basic Strategy for hard, soft, pairs, and surrender', () => {
    // Hard 16 vs 10 with surrender available -> surrender
    const res16 = getOptimalDecision({
      playerCards: [c('10'), c('6')],
      dealerUpcard: c('10'),
      trueCount: 0,
      runningCount: 0,
      rules: DEFAULT_TABLE_RULES,
      canDouble: true,
      canSplit: false,
      canSurrender: true,
      useDeviations: false,
    });
    expect(res16.action).toBe('surrender');

    // Soft 18 (A,7) vs 6 -> double
    const soft18 = getOptimalDecision({
      playerCards: [c('A'), c('7')],
      dealerUpcard: c('6'),
      trueCount: 0,
      runningCount: 0,
      rules: DEFAULT_TABLE_RULES,
      canDouble: true,
      canSplit: false,
      canSurrender: true,
      useDeviations: false,
    });
    expect(soft18.action).toBe('double');

    // Pair of 8s vs 10 -> split
    const pair8 = getOptimalDecision({
      playerCards: [c('8', 'spades'), c('8', 'hearts')],
      dealerUpcard: c('10'),
      trueCount: 0,
      runningCount: 0,
      rules: DEFAULT_TABLE_RULES,
      canDouble: true,
      canSplit: true,
      canSurrender: true,
      useDeviations: false,
    });
    expect(pair8.action).toBe('split');
  });

  it('triggers Illustrious 18 Insurance at TC >= +3', () => {
    expect(getInsuranceAdvice(2, true).takeInsurance).toBe(false);
    expect(getInsuranceAdvice(3, true).takeInsurance).toBe(true);
    expect(getInsuranceAdvice(4, false).takeInsurance).toBe(false);
  });

  it('applies Illustrious 18 deviations below and at/above index thresholds', () => {
    // 16 vs 10 (no surrender): Hit at RC <= 0, Stand at RC > 0
    const hit16 = getOptimalDecision({
      playerCards: [c('10'), c('6')],
      dealerUpcard: c('10'),
      trueCount: 0,
      runningCount: 0,
      rules: DEFAULT_TABLE_RULES,
      canDouble: false,
      canSplit: false,
      canSurrender: false,
      useDeviations: true,
    });
    expect(hit16.action).toBe('hit');

    const stand16 = getOptimalDecision({
      playerCards: [c('10'), c('6')],
      dealerUpcard: c('10'),
      trueCount: 0,
      runningCount: 1,
      rules: DEFAULT_TABLE_RULES,
      canDouble: false,
      canSplit: false,
      canSurrender: false,
      useDeviations: true,
    });
    expect(stand16.action).toBe('stand');
    expect(stand16.isDeviation).toBe(true);

    // 12 vs 3: Hit at TC +1, Stand at TC +2
    expect(
      getOptimalDecision({
        playerCards: [c('10'), c('2')],
        dealerUpcard: c('3'),
        trueCount: 1,
        runningCount: 3,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: true,
      }).action
    ).toBe('hit');

    const stand12v3 = getOptimalDecision({
      playerCards: [c('10'), c('2')],
      dealerUpcard: c('3'),
      trueCount: 2,
      runningCount: 6,
      rules: DEFAULT_TABLE_RULES,
      canDouble: true,
      canSplit: false,
      canSurrender: true,
      useDeviations: true,
    });
    expect(stand12v3.action).toBe('stand');
    expect(stand12v3.isDeviation).toBe(true);

    // 10,10 vs 6: Stand at TC +3, Split at TC +4
    expect(
      getOptimalDecision({
        playerCards: [c('K', 'spades'), c('Q', 'hearts')],
        dealerUpcard: c('6'),
        trueCount: 3,
        runningCount: 9,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: true,
        canSurrender: true,
        useDeviations: true,
      }).action
    ).toBe('stand');

    expect(
      getOptimalDecision({
        playerCards: [c('K', 'spades'), c('Q', 'hearts')],
        dealerUpcard: c('6'),
        trueCount: 4,
        runningCount: 12,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: true,
        canSurrender: true,
        useDeviations: true,
      }).action
    ).toBe('split');

    // Negative deviation: 12 vs 5 Stand at TC -1, Hit at TC -2
    expect(
      getOptimalDecision({
        playerCards: [c('10'), c('2')],
        dealerUpcard: c('5'),
        trueCount: -1,
        runningCount: -3,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: true,
      }).action
    ).toBe('stand');

    expect(
      getOptimalDecision({
        playerCards: [c('10'), c('2')],
        dealerUpcard: c('5'),
        trueCount: -2,
        runningCount: -6,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: true,
      }).action
    ).toBe('hit');
  });

  it('applies Fab 4 surrender deviations when surrender is allowed', () => {
    // 14 vs 10: Hit at TC +2, Surrender at TC +3
    expect(
      getOptimalDecision({
        playerCards: [c('9'), c('5')],
        dealerUpcard: c('10'),
        trueCount: 2,
        runningCount: 6,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: true,
      }).action
    ).toBe('hit');

    const fab14 = getOptimalDecision({
      playerCards: [c('9'), c('5')],
      dealerUpcard: c('10'),
      trueCount: 3,
      runningCount: 9,
      rules: DEFAULT_TABLE_RULES,
      canDouble: true,
      canSplit: false,
      canSurrender: true,
      useDeviations: true,
    });
    expect(fab14.action).toBe('surrender');
    expect(fab14.isDeviation).toBe(true);
  });

  it('distinguishes S17 vs H17 soft charts and builds accurate chart highlight targets', () => {
    // S17: Soft 18 vs 2 -> Stand, Soft 19 vs 6 -> Stand
    expect(
      getOptimalDecision({
        playerCards: [c('A'), c('7')],
        dealerUpcard: c('2'),
        trueCount: 0,
        runningCount: 0,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: false,
      }).action
    ).toBe('stand');

    expect(
      getOptimalDecision({
        playerCards: [c('A'), c('8')],
        dealerUpcard: c('6'),
        trueCount: 0,
        runningCount: 0,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: false,
      }).action
    ).toBe('stand');

    // H17: Soft 18 vs 2 -> Double, Soft 19 vs 6 -> Double
    const h17Rules = { ...DEFAULT_TABLE_RULES, hitSoft17: true };
    expect(
      getOptimalDecision({
        playerCards: [c('A'), c('7')],
        dealerUpcard: c('2'),
        trueCount: 0,
        runningCount: 0,
        rules: h17Rules,
        canDouble: true,
        canSplit: false,
        canSurrender: true,
        useDeviations: false,
      }).action
    ).toBe('double');

    const effectiveS17 = getEffectiveCharts(DEFAULT_TABLE_RULES);
    const effectiveH17 = getEffectiveCharts(h17Rules);
    expect(effectiveS17.soft[18][2]).toBe('S');
    expect(effectiveH17.soft[18][2]).toBe('Ds');

    const hl = getChartHighlightTarget([c('A'), c('7')], c('9'), false);
    expect(hl).toEqual({
      section: 'soft',
      rowKey: 18,
      dealerCol: 9,
      handLabel: 'Soft 18',
    });
  });

  it('explains 3+ card Soft D/Ds fallbacks and marks chart highlights with canDouble=false', () => {
    const soft17ThreeCard = getOptimalDecision({
      playerCards: [c('3', 'diamonds'), c('A', 'diamonds'), c('3', 'spades')],
      dealerUpcard: c('4', 'spades'),
      trueCount: 0,
      runningCount: 0,
      rules: DEFAULT_TABLE_RULES,
      canDouble: false,
      canSplit: false,
      canSurrender: false,
      useDeviations: false,
    });
    expect(soft17ThreeCard.action).toBe('hit');
    expect(soft17ThreeCard.reason).toContain('Chart play is D (Double, else Hit)');
    expect(soft17ThreeCard.reason).toContain('3-card hand');

    const soft18ThreeCard = getOptimalDecision({
      playerCards: [c('3', 'diamonds'), c('A', 'diamonds'), c('4', 'spades')],
      dealerUpcard: c('4', 'spades'),
      trueCount: 0,
      runningCount: 0,
      rules: DEFAULT_TABLE_RULES,
      canDouble: false,
      canSplit: false,
      canSurrender: false,
      useDeviations: false,
    });
    expect(soft18ThreeCard.action).toBe('stand');
    expect(soft18ThreeCard.reason).toContain('Chart play is Ds (Double, else Stand)');
    expect(soft18ThreeCard.reason).toContain('3-card hand');

    expect(
      getChartHighlightTarget([c('3', 'diamonds'), c('A', 'diamonds'), c('3', 'spades')], c('4'), false)
    ).toEqual({
      section: 'soft',
      rowKey: 17,
      dealerCol: 4,
      handLabel: 'Soft 17',
      canDouble: false,
    });
  });
});
