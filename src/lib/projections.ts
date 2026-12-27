import { Exercise, MuscleGroup, Routine, Workout } from '../types';
import { calculate1RMBrzycki } from './calculations';

export type SplitRecommendation = 'push_pull' | 'push_pull_legs' | 'upper_lower';
export type RepSchemeMode = 'low_rep_heavy' | 'hypertrophy_moderate' | 'metabolic_high';

export interface ProjectionConfig {
  exerciseId: string;
  goalOneRM: number;
  horizonWeeks: number; // e.g., 12, 24, 36
  sessionsPerWeek: number; // e.g., 2, 3, 4
  split: SplitRecommendation;
  repScheme: RepSchemeMode;
  variationBoostPct: number; // Expected ceiling lift from 6-8 wk variation + overload (e.g., 14%)
  customBaseline1RM?: number; // Used if exercise has 0 logged sessions
  unit: 'lbs' | 'kg';
}

export interface ProjectionDataPoint {
  weekOffset: number; // Negative = historical, 0 = Today, Positive = projected
  label: string;
  actual1RM: number | null;
  currentTrajectory1RM: number | null;
  optimizedTrajectory1RM: number | null;
  asymptoteCeiling: number;
  goalTarget: number;
  marginalGainPerWeek: number;
}

export interface ExerciseRecommendationOption {
  exerciseId: string;
  exerciseName: string;
  category: MuscleGroup;
  splitDay: 'Push' | 'Pull' | 'Legs / Core';
  recommendedSetsReps: string;
  intensityPercent1RM: string;
  rationale: string;
  durationWeeks: string;
}

export interface ProjectionAnalysisResult {
  exerciseName: string;
  category: MuscleGroup;
  current1RM: number;
  baselineSource: 'logged' | 'custom_or_default';
  historicalCount: number;
  asymptoteCeiling: number;
  goalTarget: number;
  /**
   * "The Gainz Cliff" — Weeks from Today until muscle adaptation causes gains to taper off steeply
   * (weekly gain rate drops by 75% toward the horizontal asymptote ceiling).
   */
  gainzCliffWeeks: number;
  gainzCliffDays: number;
  gainzCliffDateLabel: string;
  currentWeeklyGainRate: number;
  gainRateAtCliff: number;
  reachesGoalCurrentPath: boolean;
  reachesGoalOptimizedPath: boolean;
  weeksToGoalOptimized: number | null;
  efficiencyComparison: {
    recommendedSchemeLabel: string;
    targetWeight: number;
    targetReps: number;
    targetSets: number;
    effectiveVolumePerSession: number;
    totalRepsRequired: number;
    highRepEquivalentReps: number;
    effortSavedPct: number;
  };
  primaryPrescription: {
    headline: string;
    actionType: 'add_weight' | 'rotate_variation_6_8_weeks' | 'maintain_push_pull_overload';
    summary: string;
    steps: string[];
  };
  recommendedExercises: ExerciseRecommendationOption[];
  series: ProjectionDataPoint[];
}

export interface MultiGoalExerciseProjection {
  exerciseId: string;
  exerciseName: string;
  category: MuscleGroup;
  current1RM: number;
  goal1RM: number;
  asymptote: number;
  gainzCliffWeeks: number;
  status: 'Accelerating' | 'Approaching Plateau' | 'Stimulus Decaying';
}

const PUSH_CATEGORIES = new Set<MuscleGroup>(['Chest', 'Shoulders']);
const PULL_CATEGORIES = new Set<MuscleGroup>(['Back']);

export function classifySplitDay(exercise: { name: string; category: MuscleGroup }): 'Push' | 'Pull' | 'Legs / Core' {
  const lower = exercise.name.toLowerCase();
  if (
    PUSH_CATEGORIES.has(exercise.category) ||
    lower.includes('tricep') ||
    lower.includes('dip') ||
    lower.includes('press') ||
    lower.includes('fly')
  ) {
    if (!lower.includes('leg press')) return 'Push';
  }
  if (
    PULL_CATEGORIES.has(exercise.category) ||
    lower.includes('curl') ||
    lower.includes('row') ||
    lower.includes('pull') ||
    lower.includes('deadlift') ||
    lower.includes('chin')
  ) {
    if (!lower.includes('leg curl') && !lower.includes('romanian')) return 'Pull';
  }
  return 'Legs / Core';
}

/**
 * Recommends biomechanically paired Push/Pull exercises & 6-8 week variations
 * emphasizing low-rep, high-weight mechanical tension.
 */
export function getGoalPathExercises(
  primaryExercise: Exercise,
  allExercises: Exercise[],
  split: SplitRecommendation
): ExerciseRecommendationOption[] {
  const primaryLower = primaryExercise.name.toLowerCase();
  const splitRole = classifySplitDay(primaryExercise);

  // Pick direct 6-8 week variation for the selected primary lift
  const directVariations = allExercises.filter((ex) => {
    if (ex.id === primaryExercise.id) return false;
    if (ex.category !== primaryExercise.category) return false;
    // Prefer different implement or angle (Barbell <-> Dumbbell, Flat <-> Incline)
    return (
      ex.equipment !== primaryExercise.equipment ||
      ex.name.toLowerCase().includes('incline') !== primaryLower.includes('incline') ||
      ex.name.toLowerCase().includes('front') ||
      ex.name.toLowerCase().includes('romanian') ||
      ex.name.toLowerCase().includes('t-bar')
    );
  });

  // Complementary antagonist / split pair lifts for a balanced Push/Pull rotation
  const targetRoleForPair = splitRole === 'Push' ? 'Pull' : 'Push';
  const pairedLifts = allExercises.filter((ex) => {
    if (ex.id === primaryExercise.id) return false;
    const role = classifySplitDay(ex);
    return role === targetRoleForPair && (ex.equipment === 'Barbell' || ex.equipment === 'Dumbbell' || ex.equipment === 'Bodyweight');
  });

  const secondarySupport = allExercises.filter((ex) => {
    if (ex.id === primaryExercise.id) return false;
    return classifySplitDay(ex) === splitRole && ex.category !== primaryExercise.category;
  });

  const picks: ExerciseRecommendationOption[] = [];

  if (directVariations[0]) {
    const v = directVariations[0];
    picks.push({
      exerciseId: v.id,
      exerciseName: v.name,
      category: v.category,
      splitDay: classifySplitDay(v),
      recommendedSetsReps: '4 × 5 reps',
      intensityPercent1RM: '82–87% 1RM (RPE 8.5)',
      rationale: `Rotate from ${primaryExercise.name} for a 6–8 week block to introduce a fresh joint angle and clear neural habituation.`,
      durationWeeks: '6–8 weeks',
    });
  }

  if (pairedLifts[0]) {
    const p = pairedLifts[0];
    picks.push({
      exerciseId: p.id,
      exerciseName: p.name,
      category: p.category,
      splitDay: classifySplitDay(p),
      recommendedSetsReps: '4 × 4–6 reps',
      intensityPercent1RM: '85% 1RM (RPE 8)',
      rationale:
        split === 'push_pull'
          ? `Antagonist ${classifySplitDay(p)} anchor stabilizes joint balance and drives total weekly tonnage inside a Push/Pull split.`
          : `Heavy compound ${classifySplitDay(p)} pair for structural balance.`,
      durationWeeks: '6–8 weeks',
    });
  }

  if (secondarySupport[0]) {
    const s = secondarySupport[0];
    picks.push({
      exerciseId: s.id,
      exerciseName: s.name,
      category: s.category,
      splitDay: classifySplitDay(s),
      recommendedSetsReps: '3 × 5–6 reps',
      intensityPercent1RM: '80–85% 1RM (RPE 8)',
      rationale: `Heavy accessory targeting weak-point lockout / synergist strength without junk-volume fatigue.`,
      durationWeeks: '6–8 weeks',
    });
  }

  if (pairedLifts[1]) {
    const p2 = pairedLifts[1];
    picks.push({
      exerciseId: p2.id,
      exerciseName: p2.name,
      category: p2.category,
      splitDay: classifySplitDay(p2),
      recommendedSetsReps: '3 × 6 reps',
      intensityPercent1RM: '80% 1RM (RPE 8)',
      rationale: `Secondary Pull/Push overload finisher to lock in high-tension volume efficiently.`,
      durationWeeks: '6–8 weeks',
    });
  }

  return picks;
}

/**
 * Fits a saturating exponential adaptation distribution curve:
 *   1RM(t) = base + (M_inf - base) * (1 - exp(-k * t))
 * Calculates "The Gainz Cliff" — the week where weekly gain velocity drops by 75%
 * as muscles accommodate to the repeated stimulation and plateau friction peaks.
 */
export function computeAsymptoticProjection(
  workouts: Workout[],
  exercise: Exercise,
  allExercises: Exercise[],
  config: ProjectionConfig
): ProjectionAnalysisResult {
  const unitStep = config.unit === 'kg' ? 2.5 : 5;
  const chronological = [...workouts].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  // Extract logged sessions for this exercise
  const rawSessions: { timestamp: number; e1rm: number }[] = [];
  for (const w of chronological) {
    const exMatch = w.exercises.find(
      (e) =>
        e.exerciseId === exercise.id ||
        e.exerciseName.toLowerCase() === exercise.name.toLowerCase()
    );
    if (!exMatch) continue;
    const completed = exMatch.sets.filter((s) => s.completed && s.weight > 0 && s.reps > 0);
    if (completed.length === 0) continue;

    let sessionBest1RM = 0;
    for (const s of completed) {
      const est = calculate1RMBrzycki(s.weight, s.reps);
      if (est > sessionBest1RM) sessionBest1RM = est;
    }
    if (sessionBest1RM > 0) {
      rawSessions.push({
        timestamp: new Date(w.startTime).getTime(),
        e1rm: sessionBest1RM,
      });
    }
  }

  const hasHistory = rawSessions.length > 0;
  const defaultBase = config.unit === 'kg' ? 80 : 175;
  const current1RM = hasHistory
    ? rawSessions[rawSessions.length - 1].e1rm
    : Math.max(20, config.customBaseline1RM ?? defaultBase);

  // Determine adaptation ceiling M_inf under current static stimulus
  // Estimate historical gain slope to calibrate k (adaptation decay rate)
  let observedWeeklyGain = config.unit === 'kg' ? 1.0 : 2.2;
  if (rawSessions.length >= 2) {
    const first = rawSessions[0];
    const last = rawSessions[rawSessions.length - 1];
    const spanWeeks = Math.max(1, (last.timestamp - first.timestamp) / (7 * 24 * 3600 * 1000));
    const gainDiff = last.e1rm - first.e1rm;
    if (gainDiff > 0) {
      observedWeeklyGain = Math.min(config.unit === 'kg' ? 3.5 : 8, Math.max(0.4, gainDiff / spanWeeks));
    } else {
      // Flat or declining recent sessions -> faster approach to asymptote
      observedWeeklyGain = config.unit === 'kg' ? 0.45 : 1.0;
    }
  }

  // Headroom before current stimulus saturates (~8.5% to 12.5% above current depending on history)
  const sessionsPenalty = rawSessions.length >= 6 ? 0.085 : 0.125;
  const asymptoteCeiling = Math.round(
    Math.max(current1RM + unitStep * 2, current1RM * (1 + sessionsPenalty))
  );

  // Decay rate k (per week) ties observed initial slope v0 = k * (M_inf - current1RM)
  const headroom = Math.max(5, asymptoteCeiling - current1RM);
  const kBase = Math.min(0.28, Math.max(0.065, observedWeeklyGain / headroom));
  // Higher weekly frequency accelerates neural habituation slightly unless varied
  const kCurrent = kBase * (0.85 + Math.min(4, config.sessionsPerWeek) * 0.07);

  // The Gainz Cliff calculation:
  // Gain velocity at week t is v(t) = k * headroom * e^(-k*t).
  // Muscles adapt along an exponential diminishing-returns curve until v(t) drops to 25%
  // of initial slope (e^(-k*t) = 0.25), i.e. t_cliff = ln(4) / k ≈ 1.3863 / k weeks.
  const rawCliff = Math.log(4) / kCurrent;
  const gainzCliffWeeks = Number(Math.min(config.horizonWeeks, Math.max(2.5, rawCliff)).toFixed(1));
  const gainzCliffDays = Math.round(gainzCliffWeeks * 7);

  const cliffDate = new Date(Date.now() + gainzCliffDays * 24 * 3600 * 1000);
  const gainzCliffDateLabel = cliffDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });

  const currentWeeklyGainRate = Number((kCurrent * headroom).toFixed(2));
  const gainRateAtCliff = Number((currentWeeklyGainRate * Math.exp(-kCurrent * gainzCliffWeeks)).toFixed(2));

  // Goal & Optimized Push/Pull Low-Rep Variation path
  const goalTarget = Math.max(current1RM + unitStep, config.goalOneRM);
  // Changing exercise/stimulus + adding weight at the Gainz Cliff lifts the asymptote ceiling
  const splitBonus = config.split === 'push_pull' ? 1.04 : 1.0;
  const repSchemeBonus = config.repScheme === 'low_rep_heavy' ? 1.05 : 1.0;
  const optimizedCeiling = Math.round(
    Math.max(goalTarget + unitStep * 2, asymptoteCeiling * (1 + config.variationBoostPct / 100) * splitBonus * repSchemeBonus)
  );
  const optimizedHeadroom = Math.max(10, optimizedCeiling - current1RM);
  const kOptimized = kCurrent * 0.72; // Varied stimulus sustains linear adaptation longer

  // Build chart series from historical window (-weeks) through +horizonWeeks
  const series: ProjectionDataPoint[] = [];
  const latestTs = hasHistory ? rawSessions[rawSessions.length - 1].timestamp : Date.now();

  if (rawSessions.length >= 2) {
    // Include up to last 6 logged historical sessions with negative week offsets
    const recentHist = rawSessions.slice(-6);
    recentHist.forEach((pt, idx) => {
      const weeksAgo = Number(((pt.timestamp - latestTs) / (7 * 24 * 3600 * 1000)).toFixed(1));
      const isLatest = idx === recentHist.length - 1;
      series.push({
        weekOffset: weeksAgo,
        label: isLatest ? 'Now' : `${weeksAgo}w`,
        actual1RM: pt.e1rm,
        currentTrajectory1RM: isLatest ? pt.e1rm : null,
        optimizedTrajectory1RM: isLatest ? pt.e1rm : null,
        asymptoteCeiling,
        goalTarget,
        marginalGainPerWeek: isLatest ? currentWeeklyGainRate : 0,
      });
    });
  } else {
    series.push({
      weekOffset: 0,
      label: 'Now',
      actual1RM: current1RM,
      currentTrajectory1RM: current1RM,
      optimizedTrajectory1RM: current1RM,
      asymptoteCeiling,
      goalTarget,
      marginalGainPerWeek: currentWeeklyGainRate,
    });
  }

  // Forward projection points every 2 weeks (or 1 week for short horizons)
  const stepWeeks = config.horizonWeeks <= 12 ? 1 : 2;
  let weeksToGoalOptimized: number | null = null;

  for (let w = stepWeeks; w <= config.horizonWeeks; w += stepWeeks) {
    const projectedCurrent = Number(
      (current1RM + headroom * (1 - Math.exp(-kCurrent * w))).toFixed(1)
    );

    // Before Gainz Cliff: base progression; After Gainz Cliff: 6–8 week variation overload surge
    const postCliffBoost =
      w <= gainzCliffWeeks
        ? 0
        : (optimizedCeiling - asymptoteCeiling) * (1 - Math.exp(-0.14 * (w - gainzCliffWeeks)));
    const projectedOpt = Number(
      (
        current1RM +
        Math.min(optimizedHeadroom, headroom * (1 - Math.exp(-kOptimized * w)) + postCliffBoost)
      ).toFixed(1)
    );

    if (weeksToGoalOptimized === null && projectedOpt >= goalTarget) {
      weeksToGoalOptimized = w;
    }

    const marginal = Number((kCurrent * headroom * Math.exp(-kCurrent * w)).toFixed(2));
    series.push({
      weekOffset: w,
      label: `+${w}w`,
      actual1RM: null,
      currentTrajectory1RM: projectedCurrent,
      optimizedTrajectory1RM: projectedOpt,
      asymptoteCeiling,
      goalTarget,
      marginalGainPerWeek: marginal,
    });
  }

  // Low-Rep High-Weight vs High-Rep volume efficiency breakdown
  const schemeIntensity =
    config.repScheme === 'low_rep_heavy'
      ? 0.85
      : config.repScheme === 'hypertrophy_moderate'
      ? 0.725
      : 0.6;
  const targetReps =
    config.repScheme === 'low_rep_heavy'
      ? 5
      : config.repScheme === 'hypertrophy_moderate'
      ? 10
      : 15;
  const targetSets = config.repScheme === 'low_rep_heavy' ? 4 : 3;
  const targetWeight = Math.max(
    unitStep,
    Math.round((current1RM * schemeIntensity) / unitStep) * unitStep
  );
  const effectiveVolumePerSession = Math.round(targetWeight * targetReps * targetSets);
  const totalRepsRequired = targetSets * targetReps;
  // Equivalent tonnage at 60% 1RM high-rep training requires far more total reps & fatigue
  const highRepWeight = Math.max(unitStep, Math.round((current1RM * 0.6) / unitStep) * unitStep);
  const highRepEquivalentReps = Math.round(effectiveVolumePerSession / highRepWeight);
  const effortSavedPct = Math.max(
    0,
    Math.round(((highRepEquivalentReps - totalRepsRequired) / Math.max(1, highRepEquivalentReps)) * 100)
  );

  // Action prescription tuned to current Gainz Cliff horizon
  const nextLoadTarget = current1RM + unitStep;
  const isImmediateFallOff = gainzCliffWeeks <= 6.5;
  const primaryPrescription: ProjectionAnalysisResult['primaryPrescription'] = isImmediateFallOff
    ? {
        headline: `Gainz Cliff hits in ${gainzCliffWeeks} weeks (${gainzCliffDays} days)`,
        actionType: 'rotate_variation_6_8_weeks',
        summary: `Because your muscles accommodate quickly under the same stimulus, weekly 1RM gains taper by 75% down to ${gainRateAtCliff} ${config.unit}/wk around week +${gainzCliffWeeks}. Rotate to a new compound variation for a 6–8 week Push/Pull heavy block while adding +${unitStep} ${config.unit} micro-loads.`,
        steps: [
          `Push working top-set load by +${unitStep} ${config.unit} toward ${nextLoadTarget} ${config.unit} estimated 1RM while keeping RPE 8–9.`,
          `Run a 6–8 week Push/Pull variation cycle (${targetSets}×${targetReps} at ~85% 1RM) to restore motor-unit recruitment before gains stall out.`,
          `Group Push & Pull blocks cleanly with 90–120s superset rest so high-weight tonnage stays crisp without metabolic junk fatigue.`,
        ],
      }
    : {
        headline: `Optimal overload window active until the Gainz Cliff (+${gainzCliffWeeks} weeks)`,
        actionType: 'add_weight',
        summary: `Your muscles haven't fully accommodated yet (~${currentWeeklyGainRate} ${config.unit}/wk gain pace). Keep adding +${unitStep} ${config.unit} weekly on low-rep heavy Push/Pull days, then introduce a 6–8 week exercise variation around week ${Math.round(gainzCliffWeeks)} before gains taper off steeply.`,
        steps: [
          `Add +${unitStep} ${config.unit} whenever all ${targetSets}×${targetReps} sets finish below RPE 8.5.`,
          `Alternate Push and Pull heavy sessions (${config.sessionsPerWeek}×/wk) so agonistic joints recover while weekly tonnage climbs.`,
          `Pre-schedule your 6–8 week exercise rotation at the Gainz Cliff (+${gainzCliffWeeks}w / ${gainzCliffDateLabel}) to raise your asymptote ceiling.`,
        ],
      };

  const recommendedExercises = getGoalPathExercises(exercise, allExercises, config.split);
  const finalProjectedCurrent =
    series[series.length - 1]?.currentTrajectory1RM ?? current1RM;
  const finalProjectedOptimized =
    series[series.length - 1]?.optimizedTrajectory1RM ?? current1RM;

  return {
    exerciseName: exercise.name,
    category: exercise.category,
    current1RM,
    baselineSource: hasHistory ? 'logged' : 'custom_or_default',
    historicalCount: rawSessions.length,
    asymptoteCeiling,
    goalTarget,
    gainzCliffWeeks,
    gainzCliffDays,
    gainzCliffDateLabel,
    currentWeeklyGainRate,
    gainRateAtCliff,
    reachesGoalCurrentPath: finalProjectedCurrent >= goalTarget,
    reachesGoalOptimizedPath: finalProjectedOptimized >= goalTarget,
    weeksToGoalOptimized,
    efficiencyComparison: {
      recommendedSchemeLabel:
        config.repScheme === 'low_rep_heavy'
          ? 'Low-Rep High-Weight (Push/Pull)'
          : config.repScheme === 'hypertrophy_moderate'
          ? 'Moderate Hypertrophy'
          : 'High-Rep Endurance',
      targetWeight,
      targetReps,
      targetSets,
      effectiveVolumePerSession,
      totalRepsRequired,
      highRepEquivalentReps,
      effortSavedPct,
    },
    primaryPrescription,
    recommendedExercises,
    series,
  };
}

/**
 * Summarizes multiple selected lifts for portfolio/goal exploration across a Push/Pull split.
 */
export function evaluateMultiExerciseGoals(
  workouts: Workout[],
  selectedExercises: Exercise[],
  goalIncrementPct: number = 12,
  unit: 'lbs' | 'kg' = 'lbs'
): MultiGoalExerciseProjection[] {
  const defaultBase = unit === 'kg' ? 75 : 165;
  const unitStep = unit === 'kg' ? 2.5 : 5;

  return selectedExercises.map((ex) => {
    const analysis = computeAsymptoticProjection(workouts, ex, selectedExercises, {
      exerciseId: ex.id,
      goalOneRM: Math.round((defaultBase * (1 + goalIncrementPct / 100)) / unitStep) * unitStep,
      horizonWeeks: 16,
      sessionsPerWeek: 3,
      split: 'push_pull',
      repScheme: 'low_rep_heavy',
      variationBoostPct: 14,
      unit,
    });

    const goal1RM =
      Math.round((analysis.current1RM * (1 + goalIncrementPct / 100)) / unitStep) * unitStep;
    const status: MultiGoalExerciseProjection['status'] =
      analysis.gainzCliffWeeks <= 5.5
        ? 'Stimulus Decaying'
        : analysis.gainzCliffWeeks <= 9
        ? 'Approaching Plateau'
        : 'Accelerating';

    return {
      exerciseId: ex.id,
      exerciseName: ex.name,
      category: ex.category,
      current1RM: analysis.current1RM,
      goal1RM,
      asymptote: analysis.asymptoteCeiling,
      gainzCliffWeeks: analysis.gainzCliffWeeks,
      status,
    };
  });
}

/**
 * Builds a ready-to-run 6-8 week Low-Rep Heavy Push/Pull routine from explored exercises.
 */
export function buildPushPullVariationRoutine(
  primaryExercise: Exercise,
  selectedGoalExercises: Exercise[],
  analysis: ProjectionAnalysisResult,
  unit: 'lbs' | 'kg'
): Routine {
  const step = unit === 'kg' ? 2.5 : 5;
  const roundLoad = (val: number) => Math.max(step, Math.round(val / step) * step);
  const workingWeight = analysis.efficiencyComparison.targetWeight;

  const uniqueExercises = [
    primaryExercise,
    ...selectedGoalExercises.filter((e) => e.id !== primaryExercise.id),
  ].slice(0, 5);

  return {
    id: `routine_explore_${Date.now()}`,
    name: `Push/Pull Heavy Block (${primaryExercise.name.split(' ')[0]} Focus)`,
    folder: '6-8 Week Overload Blocks',
    notes: `Generated from Data Explorer · Run for 6–8 weeks before the Gainz Cliff (${analysis.gainzCliffWeeks}w) · Target 4–6 reps @ 82–88% 1RM`,
    exercises: uniqueExercises.map((ex, idx) => {
      const estBase = idx === 0 ? workingWeight : roundLoad(workingWeight * 0.72);
      const role = classifySplitDay(ex);
      const isPairable = idx === 1 || idx === 2;
      return {
        exerciseId: ex.id,
        exerciseName: ex.name,
        category: ex.category,
        supersetId: isPairable ? 'ss_pp_block' : undefined,
        notes: `${role} · 6–8 wk heavy block (${analysis.efficiencyComparison.targetReps} reps)`,
        defaultSets: [
          { type: 'warmup', weight: roundLoad(estBase * 0.65), reps: 6 },
          { type: 'normal', weight: estBase, reps: 5 },
          { type: 'normal', weight: estBase, reps: 5 },
          { type: 'normal', weight: roundLoad(estBase + step), reps: 4 },
        ],
      };
    }),
    supersetRestTimers: { ss_pp_block: 105 },
  };
}
