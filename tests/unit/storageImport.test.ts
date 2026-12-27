import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStorageManager } from '../../src/lib/storage';
import type { Workout } from '../../src/types';

describe('workout import keys', () => {
  it('treats the same calendar day and workout name as a duplicate', () => {
    const first: Workout = {
      id: 'a',
      name: 'Push Day',
      startTime: '2026-12-26T18:00:00.000Z',
      durationSeconds: 1800,
      exercises: [],
    };
    const second: Workout = {
      ...first,
      id: 'b',
      startTime: '2026-12-26T21:15:00.000Z',
    };
    assert.equal(
      LocalStorageManager.workoutImportKey(first),
      LocalStorageManager.workoutImportKey(second)
    );
  });
});
