import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

const memStorage = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => memStorage.get(k) ?? null,
  setItem: (k: string, v: string) => {
    memStorage.set(k, String(v));
  },
  removeItem: (k: string) => {
    memStorage.delete(k);
  },
  clear: () => {
    memStorage.clear();
  },
};

import { LocalStorageManager } from '../../src/lib/storage';
import { SQLiteLocalEngine } from '../../src/lib/sqliteEngine';
import { BackendSyncService } from '../../src/lib/backendSync';
import { buildPushPullVariationRoutine, computeAsymptoticProjection } from '../../src/lib/projections';
import { DEFAULT_EXERCISES } from '../../src/lib/defaultExercises';
import type { BodyWeightEntry, QuickNote, Routine, Workout } from '../../src/types';

describe('Commit Functional Verification Suite', () => {
  beforeEach(() => {
    memStorage.clear();
  });

  it('starts clean without synthetic placeholder workouts or body weights until demo data is requested', async () => {
    await LocalStorageManager.init();
    assert.equal((await LocalStorageManager.getWorkouts()).length, 0);
    assert.equal((await LocalStorageManager.getBodyWeights()).length, 0);
    assert.equal((await LocalStorageManager.getQuickNotes()).length, 0);

    // Explicit opt-in demo seed still works for users who want sample curves
    await LocalStorageManager.loadDemoData();
    assert.ok((await LocalStorageManager.getWorkouts()).length > 0);
    assert.ok((await LocalStorageManager.getBodyWeights()).length > 0);

    // Clear removes all logged data cleanly
    await LocalStorageManager.clearAllData();
    assert.equal((await LocalStorageManager.getWorkouts()).length, 0);
    assert.equal((await LocalStorageManager.getBodyWeights()).length, 0);
  });

  it('persists supersets, rest modes, and RPE into SQLite WASM and roundtrips .sqlite binary cleanly', async () => {
    await SQLiteLocalEngine.init();
    const bench = DEFAULT_EXERCISES[0];
    const row = DEFAULT_EXERCISES.find((e) => e.id === 'ex_bent_over_row_barbell')!;

    const workout: Workout = {
      id: 'w_commit_func_1',
      name: 'Heavy Push/Pull Block',
      startTime: '2026-10-12T17:00:00.000Z',
      endTime: '2026-10-12T17:48:00.000Z',
      durationSeconds: 2880,
      supersetRestTimers: { ss_push_pull: 120 },
      supersetRestModes: { ss_push_pull: 'round' },
      exercises: [
        {
          id: 'we_push_1',
          exerciseId: bench.id,
          exerciseName: bench.name,
          category: 'Chest',
          supersetId: 'ss_push_pull',
          sets: [
            { id: 's1', type: 'normal', weight: 235, reps: 5, completed: true, rpe: 8.5 },
          ],
        },
        {
          id: 'we_pull_1',
          exerciseId: row.id,
          exerciseName: row.name,
          category: 'Back',
          supersetId: 'ss_push_pull',
          sets: [
            { id: 's2', type: 'normal', weight: 205, reps: 5, completed: true, rpe: 8 },
          ],
        },
      ],
    };

    const routine: Routine = {
      id: 'r_pp_func',
      name: 'Push/Pull 5s',
      exercises: [],
      supersetRestTimers: { ss_push_pull: 120 },
    };

    await SQLiteLocalEngine.syncFullState({
      workouts: [workout],
      exercises: [bench, row],
      routines: [routine],
      personalRecords: [],
      bodyWeights: [{ id: 'bw1', date: '2026-10-12', weight: 180.5, unit: 'lbs' } as BodyWeightEntry],
      quickNotes: [
        {
          id: 'qn1',
          title: 'Setup',
          content: 'Tight scaps on heavy sets',
          category: 'Form Cue',
          createdAt: '2026-10-12T00:00:00.000Z',
          updatedAt: '2026-10-12T00:00:00.000Z',
        } as QuickNote,
      ],
    });

    // SQL query checks superset grouping & RPE filter
    const res = await SQLiteLocalEngine.executeReadQuery(
      'SELECT we.exercise_name, we.superset_id, s.weight, s.rpe FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id WHERE s.rpe >= ? ORDER BY s.weight DESC',
      [8]
    );
    assert.equal(res.rowCount, 2);
    assert.equal(res.rows[0][1], 'ss_push_pull');

    // Guardrails reject mutating/chained SQL
    await assert.rejects(() => SQLiteLocalEngine.executeReadQuery('DROP TABLE workouts'), /read-only/i);
    await assert.rejects(() => SQLiteLocalEngine.executeReadQuery('SELECT 1; DELETE FROM workouts'), /Multiple SQL statements/i);
    await assert.rejects(() => SQLiteLocalEngine.executeReadQuery('PRAGMA user_version = 1'), /read-only/i);
    await assert.rejects(
      () => SQLiteLocalEngine.executeReadQuery('WITH x AS (SELECT 1) DELETE FROM workouts'),
      /read-only/i
    );

    // Export binary sqlite and verify SQLite 3 magic header + roundtrip import
    const bytes = await SQLiteLocalEngine.exportSqliteBytes();
    assert.equal(new TextDecoder().decode(bytes.slice(0, 15)), 'SQLite format 3');

    const imported = await SQLiteLocalEngine.importSqliteBytes(
      Uint8Array.from(bytes).buffer
    );
    assert.equal(imported.workouts.length, 1);
    assert.equal(imported.workouts[0].supersetRestTimers?.ss_push_pull, 120);
    assert.equal(imported.workouts[0].supersetRestModes?.ss_push_pull, 'round');
    assert.equal(imported.workouts[0].exercises[0].sets[0].rpe, 8.5);

    const fs = await import('node:fs');
    for (const wasmPath of ['public/sql-wasm.wasm', 'public/sql-wasm-browser.wasm']) {
      const wasmBytes = fs.readFileSync(wasmPath);
      assert.equal(wasmBytes[0], 0x00, `${wasmPath} byte 0 must be 0x00`);
      assert.equal(wasmBytes[1], 0x61, `${wasmPath} byte 1 must be 'a'`);
      assert.equal(wasmBytes[2], 0x73, `${wasmPath} byte 2 must be 's'`);
      assert.equal(wasmBytes[3], 0x6d, `${wasmPath} byte 3 must be 'm'`);
    }
  });

  it('connects projection explorer -> 6-8w Push/Pull routine -> backend sync payload cleanly', () => {
    const bench = DEFAULT_EXERCISES[0];
    const row = DEFAULT_EXERCISES.find((e) => e.id === 'ex_bent_over_row_barbell')!;
    const analysis = computeAsymptoticProjection([], bench, DEFAULT_EXERCISES, {
      exerciseId: bench.id,
      goalOneRM: 265,
      horizonWeeks: 24,
      sessionsPerWeek: 3,
      split: 'push_pull',
      repScheme: 'low_rep_heavy',
      variationBoostPct: 14,
      customBaseline1RM: 225,
      unit: 'lbs',
    });

    const generated = buildPushPullVariationRoutine(bench, [bench, row], analysis, 'lbs');
    const workout: Workout = {
      id: 'w_gen_1',
      name: generated.name,
      startTime: new Date().toISOString(),
      durationSeconds: 1800,
      supersetRestTimers: generated.supersetRestTimers,
      exercises: generated.exercises.map((ge, idx) => ({
        id: `we_gen_${idx}`,
        exerciseId: ge.exerciseId,
        exerciseName: ge.exerciseName,
        category: ge.category,
        supersetId: ge.supersetId,
        sets: ge.defaultSets.map((ds, sIdx) => ({
          id: `s_gen_${idx}_${sIdx}`,
          type: ds.type,
          weight: ds.weight,
          reps: ds.reps,
          rpe: 8.5,
          completed: true,
        })),
      })),
    };

    const backendSets = BackendSyncService.mapWorkoutToBackendSets(workout, 'lbs');
    assert.ok(backendSets.length > 0);
    assert.ok(backendSets.some((s) => s.superset_id === 'ss_pp_block' && s.superset_rest_seconds === 105));
  });

  it('enforces immutable IronGrindr branding, tagline, zero VITE_APP_NAME override, zero deltaT, and Compose upstream alignment', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');

    const indexHtml = fs.readFileSync('index.html', 'utf8');
    const viteConfig = fs.readFileSync('vite.config.ts', 'utf8');
    const composeYml = fs.readFileSync('docker/docker-compose.yml', 'utf8');
    const nginxCompose = fs.readFileSync('conf/nginx.compose.conf', 'utf8');

    assert.ok(indexHtml.includes('IronGrindr'));
    assert.ok(indexHtml.includes('Local-First'));
    assert.ok(indexHtml.toLowerCase().includes('distance in feet'));
    assert.ok(viteConfig.includes("short_name: 'IronGrindr'"));
    assert.ok(viteConfig.includes('Local-First & Open Source'));

    assert.ok(composeYml.includes('irongrindr-api:'));
    assert.ok(nginxCompose.includes('http://irongrindr-api:8000'));

    const envFiles = ['conf/.env.example', 'conf/.env.development', 'conf/.env.staging', 'conf/.env.production'];
    for (const f of envFiles) {
      if (!fs.existsSync(f)) continue;
      const content = fs.readFileSync(f, 'utf8');
      assert.equal(content.includes('VITE_APP_NAME'), false, `${f} must never define VITE_APP_NAME`);
    }

    const collectFiles = (dir: string): string[] => {
      const results: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== 'assets') results.push(...collectFiles(full));
        } else if (/\.(ts|tsx|md)$/.test(entry.name)) {
          results.push(full);
        }
      }
      return results;
    };

    for (const file of [...collectFiles('src'), ...collectFiles('docs')]) {
      const text = fs.readFileSync(file, 'utf8');
      assert.equal(text.includes('deltaT'), false, `${file} must not reference deltaT`);
      assert.equal(text.includes('VITE_APP_NAME'), false, `${file} must not reference VITE_APP_NAME`);
    }
  });
});
