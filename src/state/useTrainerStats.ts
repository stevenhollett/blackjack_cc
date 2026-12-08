import { useCallback, useEffect, useState } from 'react';

export interface AccuracyStat {
  correct: number;
  total: number;
}

export interface TrainerStats {
  completedLessons: string[];
  speedBestDeckSec: number | null;
  speedTagAccuracy: AccuracyStat;
  speedDeckAccuracy: AccuracyStat;
  trueCountAccuracy: AccuracyStat;
  trueCountStreak: number;
  trueCountBestStreak: number;
  strategyAccuracy: AccuracyStat;
  deviationAccuracy: AccuracyStat;
  tableHandsPlayed: number;
  tablePlayAccuracy: AccuracyStat;
  tableBetAccuracy: AccuracyStat;
  tableSpotCheckAccuracy: AccuracyStat;
  bankroll: number;
}

const STORAGE_KEY = 'blackjack_cc_stats_v1';

export const DEFAULT_BANKROLL = 1000;

export const INITIAL_STATS: TrainerStats = {
  completedLessons: [],
  speedBestDeckSec: null,
  speedTagAccuracy: { correct: 0, total: 0 },
  speedDeckAccuracy: { correct: 0, total: 0 },
  trueCountAccuracy: { correct: 0, total: 0 },
  trueCountStreak: 0,
  trueCountBestStreak: 0,
  strategyAccuracy: { correct: 0, total: 0 },
  deviationAccuracy: { correct: 0, total: 0 },
  tableHandsPlayed: 0,
  tablePlayAccuracy: { correct: 0, total: 0 },
  tableBetAccuracy: { correct: 0, total: 0 },
  tableSpotCheckAccuracy: { correct: 0, total: 0 },
  bankroll: DEFAULT_BANKROLL,
};

function loadStats(): TrainerStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATS;
    const parsed = JSON.parse(raw) as Partial<TrainerStats>;
    return {
      ...INITIAL_STATS,
      ...parsed,
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
    };
  } catch {
    return INITIAL_STATS;
  }
}

export function formatAccuracy(stat: AccuracyStat): string {
  if (stat.total === 0) return '—';
  return `${Math.round((stat.correct / stat.total) * 100)}%`;
}

export function useTrainerStats() {
  const [stats, setStats] = useState<TrainerStats>(loadStats);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [stats]);

  const toggleLessonComplete = useCallback((lessonId: string) => {
    setStats((prev) => {
      const exists = prev.completedLessons.includes(lessonId);
      const completedLessons = exists
        ? prev.completedLessons.filter((id) => id !== lessonId)
        : [...prev.completedLessons, lessonId];
      return { ...prev, completedLessons };
    });
  }, []);

  const recordSpeedTag = useCallback((isCorrect: boolean) => {
    setStats((prev) => ({
      ...prev,
      speedTagAccuracy: {
        correct: prev.speedTagAccuracy.correct + (isCorrect ? 1 : 0),
        total: prev.speedTagAccuracy.total + 1,
      },
    }));
  }, []);

  const recordDeckCountdown = useCallback((isCorrect: boolean, elapsedSec: number) => {
    setStats((prev) => {
      const nextBest =
        isCorrect && (prev.speedBestDeckSec === null || elapsedSec < prev.speedBestDeckSec)
          ? elapsedSec
          : prev.speedBestDeckSec;
      return {
        ...prev,
        speedBestDeckSec: nextBest,
        speedDeckAccuracy: {
          correct: prev.speedDeckAccuracy.correct + (isCorrect ? 1 : 0),
          total: prev.speedDeckAccuracy.total + 1,
        },
      };
    });
  }, []);

  const recordTrueCountDrill = useCallback((isCorrect: boolean) => {
    setStats((prev) => {
      const nextStreak = isCorrect ? prev.trueCountStreak + 1 : 0;
      return {
        ...prev,
        trueCountAccuracy: {
          correct: prev.trueCountAccuracy.correct + (isCorrect ? 1 : 0),
          total: prev.trueCountAccuracy.total + 1,
        },
        trueCountStreak: nextStreak,
        trueCountBestStreak: Math.max(prev.trueCountBestStreak, nextStreak),
      };
    });
  }, []);

  const recordStrategyDrill = useCallback((isCorrect: boolean, isDeviation: boolean) => {
    setStats((prev) => ({
      ...prev,
      strategyAccuracy: {
        correct: prev.strategyAccuracy.correct + (isCorrect ? 1 : 0),
        total: prev.strategyAccuracy.total + 1,
      },
      deviationAccuracy: isDeviation
        ? {
            correct: prev.deviationAccuracy.correct + (isCorrect ? 1 : 0),
            total: prev.deviationAccuracy.total + 1,
          }
        : prev.deviationAccuracy,
    }));
  }, []);

  const recordTableBet = useCallback((isOptimal: boolean) => {
    setStats((prev) => ({
      ...prev,
      tableBetAccuracy: {
        correct: prev.tableBetAccuracy.correct + (isOptimal ? 1 : 0),
        total: prev.tableBetAccuracy.total + 1,
      },
    }));
  }, []);

  const recordTablePlay = useCallback((isOptimal: boolean) => {
    setStats((prev) => ({
      ...prev,
      tablePlayAccuracy: {
        correct: prev.tablePlayAccuracy.correct + (isOptimal ? 1 : 0),
        total: prev.tablePlayAccuracy.total + 1,
      },
    }));
  }, []);

  const recordTableSpotCheck = useCallback((isCorrect: boolean) => {
    setStats((prev) => ({
      ...prev,
      tableSpotCheckAccuracy: {
        correct: prev.tableSpotCheckAccuracy.correct + (isCorrect ? 1 : 0),
        total: prev.tableSpotCheckAccuracy.total + 1,
      },
    }));
  }, []);

  const recordTableSettlement = useCallback((handsResolved: number, netDollarChange: number) => {
    setStats((prev) => ({
      ...prev,
      tableHandsPlayed: prev.tableHandsPlayed + handsResolved,
      bankroll: Math.round((prev.bankroll + netDollarChange) * 100) / 100,
    }));
  }, []);

  const resetBankroll = useCallback(() => {
    setStats((prev) => ({ ...prev, bankroll: DEFAULT_BANKROLL }));
  }, []);

  const resetStats = useCallback(() => {
    setStats(INITIAL_STATS);
  }, []);

  return {
    stats,
    toggleLessonComplete,
    recordSpeedTag,
    recordDeckCountdown,
    recordTrueCountDrill,
    recordStrategyDrill,
    recordTableBet,
    recordTablePlay,
    recordTableSpotCheck,
    recordTableSettlement,
    resetBankroll,
    resetStats,
  };
}
