import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectSetType,
  exportToStrongCSV,
  guessMuscleCategory,
  importStrongCSV,
  parseCSVRows,
  parseDurationStringToSeconds,
} from '../../src/lib/strongCsv';
import type { Workout } from '../../src/types';

describe('Strong CSV Parser & Serializer Unit Tests', () => {
  it('tokenizes RFC 4180 CSV rows with quoted commas and escaped quotes', () => {
    const csv = `Date,Workout Name,Notes\n2026-10-01,"Push, Heavy ""Day""","Pause, tight arch"`;
    const rows = parseCSVRows(csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[1][1], 'Push, Heavy "Day"');
    assert.equal(rows[1][2], 'Pause, tight arch');
  });

  it('parses varied workout duration string formats accurately', () => {
    assert.equal(parseDurationStringToSeconds('1h 15m'), 4500);
    assert.equal(parseDurationStringToSeconds('45m'), 2700);
    assert.equal(parseDurationStringToSeconds('01:02:03'), 3723);
    assert.equal(parseDurationStringToSeconds('10:30'), 630);
  });

  it('detects set types and muscle categories reliably', () => {
    assert.equal(detectSetType('W', ''), 'warmup');
    assert.equal(detectSetType('D', ''), 'drop');
    assert.equal(detectSetType('F', ''), 'failure');
    assert.equal(detectSetType('1', 'normal working set'), 'normal');

    assert.equal(guessMuscleCategory('Incline Barbell Bench Press'), 'Chest');
    assert.equal(guessMuscleCategory('Weighted Pull Up'), 'Back');
    assert.equal(guessMuscleCategory('Barbell Squat'), 'Legs');
    assert.equal(guessMuscleCategory('Seated Overhead Press'), 'Shoulders');
  });

  it('roundtrips Workouts with RPE, warmups, drop sets, and failure sets losslessly', () => {
    const source: Workout[] = [
      {
        id: 'w_csv_1',
        name: 'Push Pull Superset',
        startTime: '2026-10-05T15:30:00.000Z',
        durationSeconds: 3600,
        notes: 'High energy session',
        exercises: [
          {
            id: 'e1',
            exerciseId: 'ex_bench_press_barbell',
            exerciseName: 'Bench Press (Barbell)',
            category: 'Chest',
            sets: [
              { id: 's1', type: 'warmup', weight: 135, reps: 8, completed: true, rpe: 6 },
              { id: 's2', type: 'normal', weight: 225, reps: 5, completed: true, rpe: 8.5, notes: 'Explosive concentric' },
              { id: 's3', type: 'drop', weight: 185, reps: 8, completed: true, rpe: 9.5 },
              { id: 's4', type: 'failure', weight: 155, reps: 10, completed: true, rpe: 10 },
            ],
          },
        ],
      },
    ];

    const csv = exportToStrongCSV(source);
    const parsed = importStrongCSV(csv);

    assert.equal(parsed.success, true);
    assert.equal(parsed.workouts.length, 1);
    assert.equal(parsed.stats.setCount, 4);
    const sets = parsed.workouts[0].exercises[0].sets;
    assert.equal(sets[0].type, 'warmup');
    assert.equal(sets[1].type, 'normal');
    assert.equal(sets[1].rpe, 8.5);
    assert.equal(sets[1].notes, 'Explosive concentric');
    assert.equal(sets[2].type, 'drop');
    assert.equal(sets[3].type, 'failure');
    assert.equal(sets[3].rpe, 10);
  });
});
