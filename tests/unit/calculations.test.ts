import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculate1RMBrzycki,
  calculate1RMEpley,
  calculateEstimated1RM,
  calculateEstimatedCalories,
  calculatePlates,
  calculateWorkingVolume,
  calculateWorkoutVolume,
  convertWeight,
  formatDuration,
  formatTimeDigital,
} from '../../src/lib/calculations';
import {
  buildPushPullVariationRoutine,
  classifySplitDay,
  computeAsymptoticProjection,
  evaluateMultiExerciseGoals,
} from '../../src/lib/projections';
import { DEFAULT_EXERCISES } from '../../src/lib/defaultExercises';
import type { Workout } from '../../src/types';

const makeWorkout = (overrides?: Partial<Workout>): Workout => ({
  id: 'w_unit_1',
  name: 'Push Heavy Day',
  startTime: '2026-10-01T12:00:00.000Z',
  durationSeconds: 3000,
  exercises: [
    {
      id: 'we_1',
      exerciseId: 'ex_bench_press_barbell',
      exerciseName: 'Bench Press (Barbell)',
      category: 'Chest',
      sets: [
        { id: 's1', type: 'warmup', weight: 135, reps: 10, completed: true, rpe: 5.5 },
        { id: 's2', type: 'normal', weight: 225, reps: 5, completed: true, rpe: 8.5 },
        { id: 's3', type: 'normal', weight: 225, reps: 5, completed: false, rpe: 9 },
      ],
    },
  ],
  ...overrides,
});

describe('Strength & Plate Calculations Unit Tests', () => {
  it('computes 1RM using Epley, Brzycki, and average formulas accurately', () => {
    assert.equal(calculate1RMEpley(0, 5), 0);
    assert.equal(calculate1RMBrzycki(225, 0), 0);
    assert.equal(calculate1RMEpley(315, 1), 315);
    assert.equal(calculate1RMBrzycki(315, 1), 315);

    const epley = calculate1RMEpley(225, 5);
    const brzycki = calculate1RMBrzycki(225, 5);
    const avg = calculateEstimated1RM(225, 5);
    assert.equal(epley, 263);
    assert.equal(brzycki, 253);
    assert.equal(avg, 258);
    // Clamps >= 37 reps safely instead of dividing by zero/negative
    assert.equal(calculate1RMBrzycki(100, 37), 150);
  });

  it('converts between lbs and kg symmetrically', () => {
    assert.equal(convertWeight(225, 'lbs', 'lbs'), 225);
    assert.equal(convertWeight(100, 'kg', 'lbs'), 220.5);
    assert.equal(convertWeight(220.5, 'lbs', 'kg'), 100);
  });

  it('breaks down barbell plates per side including microplates and remainders', () => {
    const p225 = calculatePlates(225, 'lbs', 45);
    assert.equal(p225.weightPerSide, 90);
    assert.deepEqual(p225.platesEachSide, [
      { plateWeight: 45, countEachSide: 2, color: '#0284c7' },
    ]);
    assert.equal(p225.remainder, 0);

    const pOdd = calculatePlates(142.5, 'lbs', 45);
    assert.equal(pOdd.remainder, 2.5);
  });

  it('excludes warmup and incomplete sets from working volume while counting completed volume', () => {
    const workout = makeWorkout();
    // Working: only 225*5 = 1125; Total completed: 135*10 + 225*5 = 2475
    assert.equal(calculateWorkingVolume(workout), 1125);
    assert.equal(calculateWorkoutVolume(workout, false), 2475);
  });

  it('formats durations cleanly and bounds calorie estimates', () => {
    assert.equal(formatDuration(3665), '1h 1m');
    assert.equal(formatTimeDigital(65), '01:05');
    const cals = calculateEstimatedCalories(makeWorkout());
    assert.ok(cals >= 45 && cals <= 1200);
  });
});

describe('Asymptotic 1RM Projection & Gainz Cliff Engine Unit Tests', () => {
  const bench = DEFAULT_EXERCISES.find((e) => e.id === 'ex_bench_press_barbell')!;

  const progressiveWorkouts: Workout[] = [0, 14, 28, 42].map((daysOffset, idx) => ({
    id: `w_prog_${idx}`,
    name: `Push #${idx + 1}`,
    startTime: new Date(Date.now() - (42 - daysOffset) * 24 * 3600 * 1000).toISOString(),
    durationSeconds: 2700,
    exercises: [
      {
        id: `ex_hist_${idx}`,
        exerciseId: bench.id,
        exerciseName: bench.name,
        category: 'Chest',
        sets: [
          { id: `s_${idx}`, type: 'normal', weight: 195 + idx * 10, reps: 5, completed: true, rpe: 8.5 },
        ],
      },
    ],
  }));

  it('classifies Push, Pull, and Legs/Core split assignments properly', () => {
    assert.equal(classifySplitDay({ name: 'Bench Press (Barbell)', category: 'Chest' }), 'Push');
    assert.equal(classifySplitDay({ name: 'Overhead Press (Barbell)', category: 'Shoulders' }), 'Push');
    assert.equal(classifySplitDay({ name: 'Bent Over Row (Barbell)', category: 'Back' }), 'Pull');
    assert.equal(classifySplitDay({ name: 'Squat (Barbell)', category: 'Legs' }), 'Legs / Core');
  });

  it('models approaching horizontal asymptote and positive Gainz Cliff plateau inflection', () => {
    const res = computeAsymptoticProjection(progressiveWorkouts, bench, DEFAULT_EXERCISES, {
      exerciseId: bench.id,
      goalOneRM: 295,
      horizonWeeks: 24,
      sessionsPerWeek: 3,
      split: 'push_pull',
      repScheme: 'low_rep_heavy',
      variationBoostPct: 14,
      unit: 'lbs',
    });

    assert.ok(res.current1RM >= 250, 'Latest 1RM derived from 225x5');
    assert.ok(res.asymptoteCeiling > res.current1RM, 'Asymptote ceiling sits above current 1RM');
    assert.ok(res.gainzCliffWeeks >= 2.5 && res.gainzCliffWeeks <= 24, 'Gainz Cliff stays within horizon bounds');
    assert.ok(res.gainRateAtCliff < res.currentWeeklyGainRate, 'Velocity strictly decays at Gainz Cliff');

    const futurePts = res.series.filter((p) => p.weekOffset > 0);
    assert.ok(futurePts.length >= 6);
    const lastPt = futurePts[futurePts.length - 1];
    assert.ok(
      lastPt.currentTrajectory1RM! < res.asymptoteCeiling + 0.1,
      'Static trajectory approaches without exceeding asymptote'
    );
    assert.ok(
      lastPt.optimizedTrajectory1RM! > lastPt.currentTrajectory1RM!,
      '6-8 week variation Push/Pull curve outperforms static stimulus'
    );
  });

  it('proves low-rep high-weight Push/Pull delivers same volume with fewer total reps saved', () => {
    const res = computeAsymptoticProjection(progressiveWorkouts, bench, DEFAULT_EXERCISES, {
      exerciseId: bench.id,
      goalOneRM: 295,
      horizonWeeks: 24,
      sessionsPerWeek: 3,
      split: 'push_pull',
      repScheme: 'low_rep_heavy',
      variationBoostPct: 14,
      unit: 'lbs',
    });

    assert.equal(res.efficiencyComparison.targetSets, 4);
    assert.equal(res.efficiencyComparison.targetReps, 5);
    assert.ok(res.efficiencyComparison.effortSavedPct >= 20);
    assert.ok(res.recommendedExercises.length >= 2);
    assert.ok(res.recommendedExercises.some((r) => r.durationWeeks === '6–8 weeks'));
  });

  it('builds a runnable 6-8 week Push/Pull routine and evaluates multi-lift goals', () => {
    const res = computeAsymptoticProjection([], bench, DEFAULT_EXERCISES, {
      exerciseId: bench.id,
      goalOneRM: 260,
      horizonWeeks: 16,
      sessionsPerWeek: 3,
      split: 'push_pull',
      repScheme: 'low_rep_heavy',
      variationBoostPct: 14,
      customBaseline1RM: 225,
      unit: 'lbs',
    });
    const rowEx = DEFAULT_EXERCISES.find((e) => e.id === 'ex_bent_over_row_barbell')!;
    const routine = buildPushPullVariationRoutine(bench, [bench, rowEx], res, 'lbs');

    assert.equal(routine.exercises.length, 2);
    assert.ok(routine.notes?.includes('6–8 weeks'));
    assert.ok(routine.supersetRestTimers?.ss_pp_block);

    const multi = evaluateMultiExerciseGoals(progressiveWorkouts, [bench, rowEx], 12, 'lbs');
    assert.equal(multi.length, 2);
    assert.ok(multi[0].goal1RM > multi[0].current1RM);
  });
});
