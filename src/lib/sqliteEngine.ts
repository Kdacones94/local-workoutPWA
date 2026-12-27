import initSqlJs, { Database, SqlJsStatic, SqlValue } from 'sql.js';
import {
  BodyWeightEntry,
  Exercise,
  PersonalRecord,
  QuickNote,
  Routine,
  Workout,
} from '../types';

const SQLITE_IDB_NAME = 'IronGrindrSQLiteBinaryDB';
const SQLITE_IDB_STORE = 'sqlite_files';
const SQLITE_FILE_KEY = 'irongrindr_main.sqlite';
const SQLITE_OPFS_FILENAME = 'irongrindr_main.sqlite';

export interface SqliteTableStats {
  name: string;
  rows: number;
}

export interface SqliteStatusSnapshot {
  ready: boolean;
  engine: string;
  persistenceMode: 'OPFS + IndexedDB Binary' | 'IndexedDB Binary' | 'In-Memory';
  databaseSizeBytes: number;
  lastSyncedAt: string | null;
  tables: SqliteTableStats[];
}

export interface SqliteQueryResult {
  columns: string[];
  rows: SqlValue[][];
  rowCount: number;
  executionMs: number;
}

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workouts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  energy_level TEXT,
  routine_id TEXT,
  superset_rest_json TEXT,
  superset_modes_json TEXT
);

CREATE TABLE IF NOT EXISTS workout_exercises (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  category TEXT NOT NULL,
  exercise_order INTEGER NOT NULL,
  superset_id TEXT,
  notes TEXT,
  FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workout_sets (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL,
  workout_exercise_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  set_order INTEGER NOT NULL,
  set_type TEXT NOT NULL DEFAULT 'normal',
  weight REAL NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  rpe REAL,
  distance REAL,
  seconds INTEGER,
  completed INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE,
  FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  equipment TEXT NOT NULL,
  is_custom INTEGER NOT NULL DEFAULT 0,
  default_rest_seconds INTEGER,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS routines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  folder TEXT,
  notes TEXT,
  exercises_json TEXT NOT NULL,
  last_performed TEXT,
  superset_rest_json TEXT
);

CREATE TABLE IF NOT EXISTS personal_records (
  exercise_id TEXT PRIMARY KEY,
  exercise_name TEXT NOT NULL,
  max_weight REAL NOT NULL,
  max_volume REAL NOT NULL,
  estimated_1rm REAL NOT NULL,
  best_set_weight REAL NOT NULL,
  best_set_reps INTEGER NOT NULL,
  best_set_date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS body_weights (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  weight REAL NOT NULL,
  unit TEXT NOT NULL,
  notes TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS quick_notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  color TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_workouts_start_time ON workouts(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_workout_sets_workout ON workout_sets(workout_id);
CREATE INDEX IF NOT EXISTS idx_workout_sets_exercise ON workout_sets(exercise_id);
CREATE INDEX IF NOT EXISTS idx_body_weights_date ON body_weights(date DESC);
`;

async function readBinaryFromIndexedDB(): Promise<Uint8Array | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return null;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(SQLITE_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(SQLITE_IDB_STORE)) {
          database.createObjectStore(SQLITE_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    const record = await new Promise<{ key: string; bytes: Uint8Array } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(SQLITE_IDB_STORE, 'readonly');
        const req = tx.objectStore(SQLITE_IDB_STORE).get(SQLITE_FILE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    if (record?.bytes instanceof Uint8Array) return record.bytes;
    return null;
  } catch {
    return null;
  }
}

async function writeBinaryToIndexedDB(bytes: Uint8Array): Promise<boolean> {
  if (typeof window === 'undefined' || !window.indexedDB) return false;
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(SQLITE_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(SQLITE_IDB_STORE)) {
          database.createObjectStore(SQLITE_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SQLITE_IDB_STORE, 'readwrite');
      tx.objectStore(SQLITE_IDB_STORE).put({
        key: SQLITE_FILE_KEY,
        bytes,
        updatedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

async function writeBinaryToOPFS(bytes: Uint8Array): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return false;
  try {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(SQLITE_OPFS_FILENAME, { create: true });
    // Standard main-thread FileSystemFileHandle.createWritable (Safari 15.2+ uses worker sync handle, Chrome/Edge supports createWritable)
    if (typeof fileHandle.createWritable === 'function') {
      const writable = await fileHandle.createWritable();
      await writable.write(new Uint8Array(bytes));
      await writable.close();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function readBinaryFromOPFS(): Promise<Uint8Array | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return null;
  try {
    const root = await navigator.storage.getDirectory();
    const fileHandle = await root.getFileHandle(SQLITE_OPFS_FILENAME, { create: false });
    const file = await fileHandle.getFile();
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength > 0) {
      return new Uint8Array(buffer);
    }
    return null;
  } catch {
    return null;
  }
}

class SQLiteLocalEngineImpl {
  private SQL: SqlJsStatic | null = null;
  private db: Database | null = null;
  private initPromise: Promise<Database> | null = null;
  private opfsActive = false;
  private lastSyncedAt: string | null = null;

  public async init(customBinary?: Uint8Array): Promise<Database> {
    if (this.db && !customBinary) return this.db;
    if (this.initPromise && !customBinary) return this.initPromise;

    this.initPromise = (async () => {
      if (!this.SQL) {
        const isBrowser = typeof window !== 'undefined';
        this.SQL = await initSqlJs({
          locateFile: (file) => (isBrowser ? `/${file}` : `node_modules/sql.js/dist/${file}`),
        });
      }

      let initialBytes: Uint8Array | null = customBinary || null;
      if (!initialBytes) {
        const opfsBytes = await readBinaryFromOPFS();
        if (opfsBytes) {
          this.opfsActive = true;
          initialBytes = opfsBytes;
        } else {
          initialBytes = await readBinaryFromIndexedDB();
        }
      }

      if (this.db) {
        this.db.close();
      }

      this.db = initialBytes ? new this.SQL.Database(initialBytes) : new this.SQL.Database();
      this.db.exec(SCHEMA_SQL);
      // Additive migration for pre-existing binary snapshots missing newer columns
      const wColsRes = this.db.exec(`PRAGMA table_info(workouts)`);
      const wCols = new Set((wColsRes[0]?.values || []).map((r) => String(r[1])));
      if (!wCols.has('superset_modes_json')) {
        this.db.exec(`ALTER TABLE workouts ADD COLUMN superset_modes_json TEXT`);
      }
      await this.persistBinary();
      return this.db;
    })();

    try {
      return await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  public async persistBinary(): Promise<void> {
    if (!this.db) return;
    const bytes = this.db.export();
    await writeBinaryToIndexedDB(bytes);
    const opfsSaved = await writeBinaryToOPFS(bytes);
    if (opfsSaved) this.opfsActive = true;
    this.lastSyncedAt = new Date().toISOString();
  }

  public async syncFullState(payload: {
    workouts: Workout[];
    exercises: Exercise[];
    routines: Routine[];
    personalRecords: PersonalRecord[];
    bodyWeights: BodyWeightEntry[];
    quickNotes: QuickNote[];
  }): Promise<void> {
    try {
      const db = await this.init();
      db.exec('BEGIN TRANSACTION;');
      try {
        db.exec(`
          DELETE FROM workout_sets;
          DELETE FROM workout_exercises;
          DELETE FROM workouts;
          DELETE FROM exercises;
          DELETE FROM routines;
          DELETE FROM personal_records;
          DELETE FROM body_weights;
          DELETE FROM quick_notes;
        `);

        const insertEx = db.prepare(
          `INSERT INTO exercises (id, name, category, equipment, is_custom, default_rest_seconds, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        for (const ex of payload.exercises) {
          insertEx.run([
            ex.id,
            ex.name,
            ex.category,
            ex.equipment,
            ex.isCustom ? 1 : 0,
            ex.defaultRestSeconds ?? null,
            ex.notes ?? null,
          ]);
        }
        insertEx.free();

        const insertRoutine = db.prepare(
          `INSERT INTO routines (id, name, folder, notes, exercises_json, last_performed, superset_rest_json)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        for (const r of payload.routines) {
          insertRoutine.run([
            r.id,
            r.name,
            r.folder ?? null,
            r.notes ?? null,
            JSON.stringify(r.exercises || []),
            r.lastPerformed ?? null,
            r.supersetRestTimers ? JSON.stringify(r.supersetRestTimers) : null,
          ]);
        }
        insertRoutine.free();

        const insertWorkout = db.prepare(
          `INSERT INTO workouts (id, name, start_time, end_time, duration_seconds, notes, energy_level, routine_id, superset_rest_json, superset_modes_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const insertWex = db.prepare(
          `INSERT INTO workout_exercises (id, workout_id, exercise_id, exercise_name, category, exercise_order, superset_id, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        const insertSet = db.prepare(
          `INSERT INTO workout_sets (id, workout_id, workout_exercise_id, exercise_id, set_order, set_type, weight, reps, rpe, distance, seconds, completed, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );

        for (const w of payload.workouts) {
          insertWorkout.run([
            w.id,
            w.name,
            w.startTime,
            w.endTime ?? null,
            Math.round(w.durationSeconds || 0),
            w.notes ?? null,
            w.energyLevel ?? null,
            w.routineId ?? null,
            w.supersetRestTimers ? JSON.stringify(w.supersetRestTimers) : null,
            w.supersetRestModes ? JSON.stringify(w.supersetRestModes) : null,
          ]);

          (w.exercises || []).forEach((wex, exIdx) => {
            insertWex.run([
              wex.id,
              w.id,
              wex.exerciseId,
              wex.exerciseName,
              wex.category,
              exIdx + 1,
              wex.supersetId ?? null,
              wex.notes ?? null,
            ]);

            (wex.sets || []).forEach((s, sIdx) => {
              insertSet.run([
                `${w.id}::${wex.id}::${s.id}`,
                w.id,
                wex.id,
                wex.exerciseId,
                sIdx + 1,
                s.type || 'normal',
                Number(s.weight) || 0,
                Number(s.reps) || 0,
                s.rpe ?? null,
                s.distance ?? null,
                s.seconds ?? null,
                s.completed ? 1 : 0,
                s.notes ?? null,
              ]);
            });
          });
        }

        insertWorkout.free();
        insertWex.free();
        insertSet.free();

        const insertPr = db.prepare(
          `INSERT INTO personal_records (exercise_id, exercise_name, max_weight, max_volume, estimated_1rm, best_set_weight, best_set_reps, best_set_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const pr of payload.personalRecords) {
          insertPr.run([
            pr.exerciseId,
            pr.exerciseName,
            pr.maxWeight,
            pr.maxVolume,
            pr.estimated1RM,
            pr.bestSet.weight,
            pr.bestSet.reps,
            pr.bestSet.date,
          ]);
        }
        insertPr.free();

        const insertBw = db.prepare(
          `INSERT INTO body_weights (id, date, weight, unit, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const bw of payload.bodyWeights) {
          insertBw.run([
            bw.id,
            bw.date,
            bw.weight,
            bw.unit,
            bw.notes ?? null,
            bw.createdAt ?? null,
          ]);
        }
        insertBw.free();

        const insertNote = db.prepare(
          `INSERT INTO quick_notes (id, title, content, category, is_pinned, color, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const note of payload.quickNotes) {
          insertNote.run([
            note.id,
            note.title,
            note.content,
            note.category,
            note.isPinned ? 1 : 0,
            note.color ?? null,
            note.createdAt,
            note.updatedAt,
          ]);
        }
        insertNote.free();

        db.exec('COMMIT;');
      } catch (innerErr) {
        db.exec('ROLLBACK;');
        throw innerErr;
      }

      await this.persistBinary();
    } catch (err) {
      console.warn('SQLite syncFullState skipped or failed:', err);
      throw err;
    }
  }

  public async executeReadQuery(sql: string, params: SqlValue[] = []): Promise<SqliteQueryResult> {
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const db = await this.init();
    const trimmed = sql.trim().replace(/;+\s*$/, '');
    if (trimmed.includes(';')) {
      throw new Error('Multiple SQL statements are not allowed in the read-only inspector.');
    }
    const upper = trimmed.toUpperCase().replace(/\s+/g, ' ');
    const allowed =
      upper.startsWith('SELECT ') ||
      upper === 'SELECT' ||
      upper.startsWith('EXPLAIN ') ||
      upper.startsWith('WITH ') ||
      /^PRAGMA (TABLE_INFO|INDEX_LIST|INDEX_INFO|FOREIGN_KEY_LIST|DATABASE_LIST|COMPILE_OPTIONS)\b/.test(upper);
    if (!allowed) {
      throw new Error('Only read-only SELECT, WITH, EXPLAIN, or read-only PRAGMA queries are permitted in the inspector.');
    }
    if (/\b(INSERT|UPDATE|DELETE|DROP|ALTER|REPLACE|ATTACH|DETACH|VACUUM|REINDEX|CREATE)\b/.test(upper)) {
      throw new Error('Only read-only SELECT, WITH, EXPLAIN, or read-only PRAGMA queries are permitted in the inspector.');
    }

    const stmt = db.prepare(trimmed);
    try {
      if (params.length > 0) {
        stmt.bind(params);
      }
      const columns = stmt.getColumnNames();
      const rows: SqlValue[][] = [];
      while (stmt.step()) {
        rows.push(stmt.get());
      }
      const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return {
        columns,
        rows,
        rowCount: rows.length,
        executionMs: Math.max(0.01, Number((end - start).toFixed(2))),
      };
    } finally {
      stmt.free();
    }
  }

  public async exportSqliteBytes(): Promise<Uint8Array> {
    const db = await this.init();
    return db.export();
  }

  public async importSqliteBytes(buffer: ArrayBuffer): Promise<{
    workouts: Workout[];
    exercises: Exercise[];
    routines: Routine[];
    bodyWeights: BodyWeightEntry[];
    quickNotes: QuickNote[];
  }> {
    const bytes = new Uint8Array(buffer);
    const db = await this.init(bytes);

    // Validate core table existence
    const tableCheck = db.exec(
      `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('workouts','workout_exercises','workout_sets')`
    );
    const foundNames = new Set((tableCheck[0]?.values || []).map((r) => String(r[0])));
    if (!foundNames.has('workouts')) {
      throw new Error('Uploaded .sqlite file does not contain the IronGrindr / workouts schema.');
    }

    // Reconstruct domain objects cleanly
    const exercises: Exercise[] = [];
    const exRes = db.exec(
      `SELECT id, name, category, equipment, is_custom, default_rest_seconds, notes FROM exercises`
    );
    for (const row of exRes[0]?.values || []) {
      exercises.push({
        id: String(row[0]),
        name: String(row[1]),
        category: String(row[2]) as Exercise['category'],
        equipment: String(row[3]) as Exercise['equipment'],
        isCustom: Boolean(row[4]),
        defaultRestSeconds: row[5] != null ? Number(row[5]) : undefined,
        notes: row[6] != null ? String(row[6]) : undefined,
      });
    }

    const routines: Routine[] = [];
    const rRes = db.exec(
      `SELECT id, name, folder, notes, exercises_json, last_performed, superset_rest_json FROM routines`
    );
    for (const row of rRes[0]?.values || []) {
      routines.push({
        id: String(row[0]),
        name: String(row[1]),
        folder: row[2] != null ? String(row[2]) : undefined,
        notes: row[3] != null ? String(row[3]) : undefined,
        exercises: JSON.parse(String(row[4] || '[]')),
        lastPerformed: row[5] != null ? String(row[5]) : undefined,
        supersetRestTimers: row[6] ? JSON.parse(String(row[6])) : undefined,
      });
    }

    const bodyWeights: BodyWeightEntry[] = [];
    const bwRes = db.exec(`SELECT id, date, weight, unit, notes, created_at FROM body_weights ORDER BY date DESC`);
    for (const row of bwRes[0]?.values || []) {
      bodyWeights.push({
        id: String(row[0]),
        date: String(row[1]),
        weight: Number(row[2]),
        unit: (String(row[3]) === 'kg' ? 'kg' : 'lbs'),
        notes: row[4] != null ? String(row[4]) : undefined,
        createdAt: row[5] != null ? String(row[5]) : undefined,
      });
    }

    const quickNotes: QuickNote[] = [];
    const nRes = db.exec(
      `SELECT id, title, content, category, is_pinned, color, created_at, updated_at FROM quick_notes ORDER BY updated_at DESC`
    );
    for (const row of nRes[0]?.values || []) {
      quickNotes.push({
        id: String(row[0]),
        title: String(row[1]),
        content: String(row[2]),
        category: String(row[3]) as QuickNote['category'],
        isPinned: Boolean(row[4]),
        color: row[5] != null ? (String(row[5]) as QuickNote['color']) : undefined,
        createdAt: String(row[6]),
        updatedAt: String(row[7]),
      });
    }

    const workouts: Workout[] = [];
    const wRes = db.exec(
      `SELECT id, name, start_time, end_time, duration_seconds, notes, energy_level, routine_id, superset_rest_json, superset_modes_json FROM workouts ORDER BY start_time DESC`
    );

    const wexStmt = db.prepare(
      `SELECT id, exercise_id, exercise_name, category, superset_id, notes FROM workout_exercises WHERE workout_id = ? ORDER BY exercise_order ASC`
    );
    const setStmt = db.prepare(
      `SELECT id, set_type, weight, reps, rpe, distance, seconds, completed, notes FROM workout_sets WHERE workout_exercise_id = ? ORDER BY set_order ASC`
    );

    try {
      for (const wRow of wRes[0]?.values || []) {
        const wId = String(wRow[0]);
        const workoutExercises: Workout['exercises'] = [];

        wexStmt.bind([wId]);
        while (wexStmt.step()) {
          const exRow = wexStmt.get();
          const wexId = String(exRow[0]);
          const sets: Workout['exercises'][0]['sets'] = [];

          setStmt.bind([wexId]);
          while (setStmt.step()) {
            const sRow = setStmt.get();
            const rawSetId = String(sRow[0]);
            const shortSetId = rawSetId.includes('::') ? rawSetId.split('::').pop()! : rawSetId;
            sets.push({
              id: shortSetId,
              type: String(sRow[1]) as Workout['exercises'][0]['sets'][0]['type'],
              weight: Number(sRow[2]) || 0,
              reps: Number(sRow[3]) || 0,
              rpe: sRow[4] != null ? Number(sRow[4]) : undefined,
              distance: sRow[5] != null ? Number(sRow[5]) : undefined,
              seconds: sRow[6] != null ? Number(sRow[6]) : undefined,
              completed: Boolean(sRow[7]),
              notes: sRow[8] != null ? String(sRow[8]) : undefined,
            });
          }
          setStmt.reset();

          workoutExercises.push({
            id: wexId,
            exerciseId: String(exRow[1]),
            exerciseName: String(exRow[2]),
            category: String(exRow[3]) as Exercise['category'],
            supersetId: exRow[4] != null ? String(exRow[4]) : undefined,
            notes: exRow[5] != null ? String(exRow[5]) : undefined,
            sets,
          });
        }
        wexStmt.reset();

        workouts.push({
          id: wId,
          name: String(wRow[1]),
          startTime: String(wRow[2]),
          endTime: wRow[3] != null ? String(wRow[3]) : undefined,
          durationSeconds: Number(wRow[4]) || 0,
          notes: wRow[5] != null ? String(wRow[5]) : undefined,
          energyLevel: wRow[6] != null ? (String(wRow[6]) as Workout['energyLevel']) : undefined,
          routineId: wRow[7] != null ? String(wRow[7]) : undefined,
          supersetRestTimers: wRow[8] ? JSON.parse(String(wRow[8])) : undefined,
          supersetRestModes: wRow[9] ? JSON.parse(String(wRow[9])) : undefined,
          exercises: workoutExercises,
        });
      }
    } finally {
      wexStmt.free();
      setStmt.free();
    }

    await this.persistBinary();
    return { workouts, exercises, routines, bodyWeights, quickNotes };
  }

  public async getStatus(): Promise<SqliteStatusSnapshot> {
    try {
      const db = await this.init();
      const bytes = db.export();
      const tableNames = [
        'workouts',
        'workout_exercises',
        'workout_sets',
        'exercises',
        'routines',
        'personal_records',
        'body_weights',
        'quick_notes',
      ];
      const tables: SqliteTableStats[] = tableNames.map((name) => {
        const res = db.exec(`SELECT COUNT(*) FROM ${name}`);
        const count = Number(res[0]?.values?.[0]?.[0] || 0);
        return { name, rows: count };
      });

      const persistenceMode: SqliteStatusSnapshot['persistenceMode'] =
        typeof window === 'undefined'
          ? 'In-Memory'
          : this.opfsActive
          ? 'OPFS + IndexedDB Binary'
          : 'IndexedDB Binary';

      return {
        ready: true,
        engine: 'SQLite 3 (sql.js WebAssembly)',
        persistenceMode,
        databaseSizeBytes: bytes.byteLength,
        lastSyncedAt: this.lastSyncedAt,
        tables,
      };
    } catch {
      return {
        ready: false,
        engine: 'SQLite 3 (sql.js WebAssembly)',
        persistenceMode: 'In-Memory',
        databaseSizeBytes: 0,
        lastSyncedAt: null,
        tables: [],
      };
    }
  }
}

export const SQLiteLocalEngine = new SQLiteLocalEngineImpl();
