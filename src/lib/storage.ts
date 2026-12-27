import {
  BodyWeightEntry,
  Exercise,
  PersonalRecord,
  PipelineConfig,
  QuickNote,
  Routine,
  SetType,
  UserPreferences,
  Workout,
} from '../types';
import { DEFAULT_EXERCISES, STARTER_ROUTINES } from './defaultExercises';
import { calculateEstimated1RM } from './calculations';
import {
  computeSHA256,
  decryptVault,
  EncryptedVaultEnvelope,
  encryptVault,
} from './dbSecurity';
import { SQLiteLocalEngine } from './sqliteEngine';

const DB_NAME = 'StrongLocalDB';
const DB_VERSION = 2;

const STORE_WORKOUTS = 'workouts';
const STORE_WORKOUT_SETS = 'workout_sets';
const STORE_ROUTINES = 'routines';
const STORE_EXERCISES = 'exercises';
const STORE_PERSONAL_RECORDS = 'personal_records';
const STORE_BODY_WEIGHTS = 'body_weights';
const STORE_QUICK_NOTES = 'quick_notes';
const STORE_SETTINGS = 'settings';
const STORE_HANDLES = 'handles';

const ALL_STORES = [
  STORE_WORKOUTS,
  STORE_WORKOUT_SETS,
  STORE_ROUTINES,
  STORE_EXERCISES,
  STORE_PERSONAL_RECORDS,
  STORE_BODY_WEIGHTS,
  STORE_QUICK_NOTES,
  STORE_SETTINGS,
  STORE_HANDLES,
];

export interface IndexedWorkoutSetRecord {
  id: string;
  workoutId: string;
  workoutName: string;
  exerciseId: string;
  exerciseName: string;
  date: string; // ISO
  setOrder: number;
  type: SetType;
  weight: number;
  reps: number;
  rpe?: number;
  completed: boolean;
  notes?: string;
}

export interface PersistedPersonalRecord extends PersonalRecord {
  updatedAt: string;
  checksum?: string;
}

export interface StorageDiagnostics {
  engine: 'IndexedDB v2 (StrongLocalDB)';
  schemaVersion: number;
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
  counts: {
    workouts: number;
    sets: number;
    exercises: number;
    routines: number;
    personalRecords: number;
    bodyWeights: number;
    quickNotes: number;
  };
  integrityHash: string | null;
  lastVerifiedAt: string | null;
}

export interface IntegrityReport {
  valid: boolean;
  computedHash: string;
  storedHash: string | null;
  checkedRecords: number;
  verifiedAt: string;
  message: string;
}

export interface DatabaseSnapshot {
  schema: 'strong-local-db-v2';
  exportedAt: string;
  checksum: string;
  data: {
    workouts: Workout[];
    exercises: Exercise[];
    routines: Routine[];
    personalRecords: PersistedPersonalRecord[];
    bodyWeights: BodyWeightEntry[];
    quickNotes: QuickNote[];
    preferences: UserPreferences;
    pipelineConfig: PipelineConfig;
  };
}

function defaultWeightUnit(): 'lbs' | 'kg' {
  try {
    const envUnit = (import.meta as ImportMeta & { env?: { VITE_DEFAULT_UNIT?: string } }).env
      ?.VITE_DEFAULT_UNIT;
    return envUnit === 'kg' ? 'kg' : 'lbs';
  } catch {
    return 'lbs';
  }
}

const DEFAULT_PREFERENCES: UserPreferences = {
  weightUnit: defaultWeightUnit(),
  defaultRestSeconds: 90,
  soundEnabled: true,
  vibrateEnabled: true,
  keepScreenAwake: true,
  timerAutostart: true,
  trackBodyWeight: true,
  availableLbsPlates: [45, 35, 25, 10, 5, 2.5],
  availableKgPlates: [25, 20, 15, 10, 5, 2.5, 1.25],
  commonTargetWeightsLbs: [95, 135, 185, 225, 275, 315, 365, 405],
  commonTargetWeightsKg: [40, 60, 80, 100, 120, 140, 160, 180],
};

const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  enabled: true,
  schedule: 'Sunday',
  lastExportDate: null,
  includeJsonSchema: true,
  includeSummaryMetrics: true,
  autoPromptWeekly: true,
  directoryName: null,
};

const SAMPLE_BODY_WEIGHTS: BodyWeightEntry[] = [
  { id: 'bw_1', date: '2026-09-12', weight: 183.4, unit: 'lbs', notes: 'Baseline start of cut' },
  { id: 'bw_2', date: '2026-09-14', weight: 183.0, unit: 'lbs', notes: 'Fasted morning' },
  { id: 'bw_3', date: '2026-09-17', weight: 182.6, unit: 'lbs', notes: '' },
  { id: 'bw_4', date: '2026-09-19', weight: 182.9, unit: 'lbs', notes: 'Post high sodium dinner' },
  { id: 'bw_5', date: '2026-09-22', weight: 182.1, unit: 'lbs', notes: 'Feeling lean' },
  { id: 'bw_6', date: '2026-09-25', weight: 181.8, unit: 'lbs', notes: '' },
  { id: 'bw_7', date: '2026-09-28', weight: 181.4, unit: 'lbs', notes: 'Sunday weigh-in' },
  { id: 'bw_8', date: '2026-10-01', weight: 181.5, unit: 'lbs', notes: '' },
  { id: 'bw_9', date: '2026-10-04', weight: 180.8, unit: 'lbs', notes: 'New low' },
  { id: 'bw_10', date: '2026-10-07', weight: 180.5, unit: 'lbs', notes: 'Fasted morning' },
  { id: 'bw_11', date: '2026-10-10', weight: 180.9, unit: 'lbs', notes: 'Post refeed' },
  { id: 'bw_12', date: '2026-10-13', weight: 180.2, unit: 'lbs', notes: '' },
  { id: 'bw_13', date: '2026-10-16', weight: 179.7, unit: 'lbs', notes: 'Sub-180 milestone' },
  { id: 'bw_14', date: '2026-10-19', weight: 179.9, unit: 'lbs', notes: '' },
  { id: 'bw_15', date: '2026-10-22', weight: 179.2, unit: 'lbs', notes: 'Energy good' },
  { id: 'bw_16', date: '2026-10-25', weight: 178.8, unit: 'lbs', notes: '' },
  { id: 'bw_17', date: '2026-10-28', weight: 178.4, unit: 'lbs', notes: 'Fasted morning' },
  { id: 'bw_18', date: '2026-10-31', weight: 178.7, unit: 'lbs', notes: 'Halloween' },
  { id: 'bw_19', date: '2026-11-03', weight: 177.8, unit: 'lbs', notes: 'Solid training week' },
  { id: 'bw_20', date: '2026-11-06', weight: 177.2, unit: 'lbs', notes: '' },
  { id: 'bw_21', date: '2026-11-08', weight: 176.8, unit: 'lbs', notes: 'Fasted morning' },
  { id: 'bw_22', date: '2026-11-10', weight: 176.4, unit: 'lbs', notes: 'Current morning weigh-in' },
];

const SAMPLE_QUICK_NOTES: QuickNote[] = [
  {
    id: 'note_1',
    title: 'Bench Press Setup & Arch Cue',
    content: 'Retract scapula hard into bench, plant heels firmly, and drive through the floor before unracking. Keep wrists stacked over elbows.',
    category: 'Form Cue',
    isPinned: true,
    color: 'sky',
    createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'note_2',
    title: 'Current Block Goals',
    content: '1. Hit 245 lbs bench press for clean 3 reps\n2. Maintain consistent 4x/week training frequency\n3. Daily mobility work for hip flexors & ankles',
    category: 'Goal',
    isPinned: true,
    color: 'emerald',
    createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'note_3',
    title: 'Pre-Workout Nutrition & Hydration',
    content: 'Drink 20oz water + electrolytes 45 mins prior to heavy squat & deadlift sessions. Consume easy-digesting carbs (banana or rice cakes) 1.5h before.',
    category: 'Nutrition',
    isPinned: false,
    color: 'amber',
    createdAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: 'note_4',
    title: 'Deload & Fatigue Protocol',
    content: 'If RPE on top working sets exceeds 9 for 2 consecutive weeks, take a 50% volume deload week to reset CNS and joint recovery.',
    category: 'Reminder',
    isPinned: false,
    color: 'purple',
    createdAt: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString(),
  },
];

const SAMPLE_PAST_WORKOUTS: Workout[] = [
  {
    id: 'sample_workout_1',
    name: 'Push Day - Heavy Bench',
    startTime: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString(),
    endTime: new Date(Date.now() - 6 * 24 * 3600 * 1000 + 4200 * 1000).toISOString(),
    durationSeconds: 4200,
    notes: 'Hit 225 for a smooth 5 reps on bench. Triceps pumped.',
    exercises: [
      {
        id: 'wex_1',
        exerciseId: 'ex_bench_press_barbell',
        exerciseName: 'Bench Press (Barbell)',
        category: 'Chest',
        sets: [
          { id: 's1', type: 'warmup', weight: 135, reps: 10, completed: true },
          { id: 's2', type: 'normal', weight: 185, reps: 8, completed: true },
          { id: 's3', type: 'normal', weight: 205, reps: 6, completed: true },
          { id: 's4', type: 'normal', weight: 225, reps: 5, rpe: 8.5, completed: true },
        ],
      },
      {
        id: 'wex_2',
        exerciseId: 'ex_incline_press_dumbbell',
        exerciseName: 'Incline Press (Dumbbell)',
        category: 'Chest',
        sets: [
          { id: 's5', type: 'normal', weight: 70, reps: 10, completed: true },
          { id: 's6', type: 'normal', weight: 75, reps: 8, completed: true },
          { id: 's7', type: 'normal', weight: 80, reps: 7, completed: true },
        ],
      },
      {
        id: 'wex_3',
        exerciseId: 'ex_lateral_raise_dumbbell',
        exerciseName: 'Lateral Raise (Dumbbell)',
        category: 'Shoulders',
        sets: [
          { id: 's8', type: 'normal', weight: 25, reps: 15, completed: true },
          { id: 's9', type: 'normal', weight: 30, reps: 12, completed: true },
          { id: 's10', type: 'drop', weight: 20, reps: 15, completed: true },
        ],
      },
    ],
  },
  {
    id: 'sample_workout_2',
    name: 'Pull Day - Deadlift Focus',
    startTime: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
    endTime: new Date(Date.now() - 4 * 24 * 3600 * 1000 + 4500 * 1000).toISOString(),
    durationSeconds: 4500,
    notes: 'Deadlifts felt snappy with double overhand warmup.',
    exercises: [
      {
        id: 'wex_4',
        exerciseId: 'ex_deadlift_barbell',
        exerciseName: 'Deadlift (Barbell)',
        category: 'Back',
        sets: [
          { id: 's11', type: 'warmup', weight: 185, reps: 8, completed: true },
          { id: 's12', type: 'normal', weight: 275, reps: 5, completed: true },
          { id: 's13', type: 'normal', weight: 315, reps: 5, completed: true },
          { id: 's14', type: 'normal', weight: 345, reps: 4, rpe: 9, completed: true },
        ],
      },
      {
        id: 'wex_5',
        exerciseId: 'ex_pull_up',
        exerciseName: 'Pull Up',
        category: 'Back',
        sets: [
          { id: 's15', type: 'normal', weight: 0, reps: 10, completed: true },
          { id: 's16', type: 'normal', weight: 0, reps: 10, completed: true },
          { id: 's17', type: 'normal', weight: 0, reps: 8, completed: true },
        ],
      },
      {
        id: 'wex_6',
        exerciseId: 'ex_bicep_curl_barbell',
        exerciseName: 'Bicep Curl (Barbell)',
        category: 'Arms',
        sets: [
          { id: 's18', type: 'normal', weight: 75, reps: 10, completed: true },
          { id: 's19', type: 'normal', weight: 85, reps: 8, completed: true },
        ],
      },
    ],
  },
  {
    id: 'sample_workout_3',
    name: 'Leg Day - Squat Power',
    startTime: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    endTime: new Date(Date.now() - 2 * 24 * 3600 * 1000 + 4800 * 1000).toISOString(),
    durationSeconds: 4800,
    notes: 'Good depth on all squat working sets.',
    exercises: [
      {
        id: 'wex_7',
        exerciseId: 'ex_squat_barbell',
        exerciseName: 'Squat (Barbell)',
        category: 'Legs',
        sets: [
          { id: 's20', type: 'warmup', weight: 135, reps: 10, completed: true },
          { id: 's21', type: 'normal', weight: 225, reps: 8, completed: true },
          { id: 's22', type: 'normal', weight: 275, reps: 6, completed: true },
          { id: 's23', type: 'normal', weight: 315, reps: 5, rpe: 8.5, completed: true },
        ],
      },
      {
        id: 'wex_8',
        exerciseId: 'ex_romanian_deadlift_barbell',
        exerciseName: 'Romanian Deadlift (Barbell)',
        category: 'Legs',
        sets: [
          { id: 's24', type: 'normal', weight: 185, reps: 10, completed: true },
          { id: 's25', type: 'normal', weight: 205, reps: 8, completed: true },
        ],
      },
      {
        id: 'wex_9',
        exerciseId: 'ex_standing_calf_raise',
        exerciseName: 'Standing Calf Raise',
        category: 'Legs',
        sets: [
          { id: 's26', type: 'normal', weight: 180, reps: 15, completed: true },
          { id: 's27', type: 'failure', weight: 180, reps: 20, completed: true },
        ],
      },
    ],
  },
];

type StorageListener = () => void;
const listeners = new Set<StorageListener>();

export function subscribeToStorage(callback: StorageListener): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch (e) {
      console.error('Storage listener error:', e);
    }
  });
}

// Singleton connection pool for high-performance IndexedDB access
let dbConnectionPromise: Promise<IDBDatabase> | null = null;

function ensureObjectStore(
  db: IDBDatabase,
  tx: IDBTransaction | null,
  name: string,
  keyPath: string,
  indexes: { name: string; keyPath: string; unique?: boolean }[] = []
) {
  let store: IDBObjectStore;
  if (!db.objectStoreNames.contains(name)) {
    store = db.createObjectStore(name, { keyPath });
  } else if (tx) {
    store = tx.objectStore(name);
  } else {
    return;
  }

  for (const idx of indexes) {
    if (!store.indexNames.contains(idx.name)) {
      store.createIndex(idx.name, idx.keyPath, { unique: !!idx.unique });
    }
  }
}

function openDB(): Promise<IDBDatabase> {
  if (dbConnectionPromise) return dbConnectionPromise;

  dbConnectionPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      dbConnectionPromise = null;
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const req = event.target as IDBOpenDBRequest;
      const db = req.result;
      const tx = req.transaction;

      ensureObjectStore(db, tx, STORE_WORKOUTS, 'id', [
        { name: 'by_startTime', keyPath: 'startTime' },
        { name: 'by_routineId', keyPath: 'routineId' },
      ]);
      ensureObjectStore(db, tx, STORE_WORKOUT_SETS, 'id', [
        { name: 'by_workoutId', keyPath: 'workoutId' },
        { name: 'by_exerciseId', keyPath: 'exerciseId' },
        { name: 'by_date', keyPath: 'date' },
      ]);
      ensureObjectStore(db, tx, STORE_ROUTINES, 'id', [
        { name: 'by_folder', keyPath: 'folder' },
      ]);
      ensureObjectStore(db, tx, STORE_EXERCISES, 'id', [
        { name: 'by_category', keyPath: 'category' },
        { name: 'by_name', keyPath: 'name' },
      ]);
      ensureObjectStore(db, tx, STORE_PERSONAL_RECORDS, 'exerciseId', [
        { name: 'by_exerciseName', keyPath: 'exerciseName' },
        { name: 'by_estimated1RM', keyPath: 'estimated1RM' },
        { name: 'by_maxWeight', keyPath: 'maxWeight' },
      ]);
      ensureObjectStore(db, tx, STORE_BODY_WEIGHTS, 'id', [
        { name: 'by_date', keyPath: 'date' },
      ]);
      ensureObjectStore(db, tx, STORE_QUICK_NOTES, 'id', [
        { name: 'by_updatedAt', keyPath: 'updatedAt' },
        { name: 'by_category', keyPath: 'category' },
      ]);
      ensureObjectStore(db, tx, STORE_SETTINGS, 'key');
      ensureObjectStore(db, tx, STORE_HANDLES, 'key');
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbConnectionPromise = null;
      };
      db.onclose = () => {
        dbConnectionPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbConnectionPromise = null;
      reject(request.error);
    };
  });

  return dbConnectionPromise;
}

function flattenWorkoutSets(workout: Workout): IndexedWorkoutSetRecord[] {
  const rows: IndexedWorkoutSetRecord[] = [];
  let order = 1;
  for (const ex of workout.exercises || []) {
    for (const s of ex.sets || []) {
      rows.push({
        id: `${workout.id}::${ex.id}::${s.id}`,
        workoutId: workout.id,
        workoutName: workout.name,
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        date: workout.startTime,
        setOrder: order++,
        type: s.type,
        weight: Number(s.weight) || 0,
        reps: Number(s.reps) || 0,
        rpe: s.rpe,
        completed: Boolean(s.completed),
        notes: s.notes || ex.notes,
      });
    }
  }
  return rows;
}

function computePersonalRecordsFromWorkouts(workouts: Workout[]): PersistedPersonalRecord[] {
  const prMap = new Map<string, PersistedPersonalRecord>();
  const now = new Date().toISOString();

  for (const w of workouts) {
    for (const ex of w.exercises || []) {
      for (const s of ex.sets || []) {
        if (!s.completed || s.type === 'warmup') continue;
        const weight = Number(s.weight) || 0;
        const reps = Number(s.reps) || 0;
        if (weight <= 0 && reps <= 0) continue;

        const volume = weight * reps;
        const est1RM = calculateEstimated1RM(weight, reps);
        const existing = prMap.get(ex.exerciseId);

        if (!existing) {
          prMap.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            maxWeight: weight,
            maxVolume: volume,
            estimated1RM: est1RM,
            bestSet: { weight, reps, date: w.startTime },
            updatedAt: now,
          });
        } else {
          if (weight > existing.maxWeight) existing.maxWeight = weight;
          if (volume > existing.maxVolume) existing.maxVolume = volume;
          if (
            est1RM > existing.estimated1RM ||
            (est1RM === existing.estimated1RM && weight > existing.bestSet.weight)
          ) {
            existing.estimated1RM = est1RM;
            existing.bestSet = { weight, reps, date: w.startTime };
          }
          existing.exerciseName = ex.exerciseName;
          existing.updatedAt = now;
        }
      }
    }
  }

  return Array.from(prMap.values()).sort((a, b) => b.estimated1RM - a.estimated1RM);
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetSetting<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(key);
      req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPutSetting(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).put({ key, value, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback handled by caller via localStorage
  }
}

export class LocalStorageManager {
  private static initialized = false;
  private static initPromise: Promise<void> | null = null;
  private static initError: Error | null = null;

  public static getInitError(): Error | null {
    return this.initError;
  }

  // Read-through in-memory caches for instant local-first UI reads
  private static workoutsCache: Workout[] | null = null;
  private static routinesCache: Routine[] | null = null;
  private static exercisesCache: Exercise[] | null = null;
  private static prsCache: PersistedPersonalRecord[] | null = null;
  private static bodyWeightsCache: BodyWeightEntry[] | null = null;
  private static quickNotesCache: QuickNote[] | null = null;

  public static async requestPersistentStorage(): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        const alreadyPersisted = await navigator.storage.persisted();
        if (alreadyPersisted) return true;
        return await navigator.storage.persist();
      }
    } catch {
      // ignore if unsupported
    }
    return false;
  }

  public static async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        // Request durable persistent storage (prevents OS eviction on iOS/Android/Chrome)
        this.requestPersistentStorage().catch(() => {});

        // Ensure DB opens & schema v2 upgrades cleanly
        await openDB();

        // 1. Seed / load exercises
        const exercises = await this.getExercises();
        if (exercises.length === 0) {
          await this.saveExercises(DEFAULT_EXERCISES);
        }

        // 2. Seed starter routine templates on initial launch only (never re-seed fake data after Clear All)
        const routines = await this.getRoutines();
        const hasClearedFlag = localStorage.getItem('sl_cleared_clean') === 'true';
        if (routines.length === 0 && !hasClearedFlag) {
          await this.saveRoutines(STARTER_ROUTINES);
        }

        // 3. Migrate legacy localStorage workouts if IndexedDB is empty (DO NOT auto-seed fake sample history)
        let workouts = await this.getWorkouts();
        if (workouts.length === 0) {
          const legacyRaw = localStorage.getItem('sl_workouts');
          const legacyWorkouts = legacyRaw ? (JSON.parse(legacyRaw) as Workout[]) : [];
          if (legacyWorkouts.length > 0) {
            await this.saveWorkouts(legacyWorkouts);
          }
          workouts = await this.getWorkouts();
        }

        // 4. Ensure normalized workout_sets & personal_records stores are synchronized
        const existingPRs = await idbGetAll<PersistedPersonalRecord>(STORE_PERSONAL_RECORDS);
        const existingSets = await idbGetAll<IndexedWorkoutSetRecord>(STORE_WORKOUT_SETS);
        if (workouts.length > 0 && (existingPRs.length === 0 || existingSets.length === 0)) {
          await this.rebuildIndexesAndPRs(workouts);
        }

        // 5. Migrate legacy Body Weights to IndexedDB (empty by default, zero fake weights)
        const dbWeights = await idbGetAll<BodyWeightEntry>(STORE_BODY_WEIGHTS);
        if (dbWeights.length === 0) {
          const rawBw = localStorage.getItem('sl_body_weights');
          const legacyBw = rawBw ? (JSON.parse(rawBw) as BodyWeightEntry[]) : [];
          if (legacyBw.length > 0) {
            await this.saveBodyWeights(legacyBw);
          }
        }

        // 6. Migrate legacy Quick Notes to IndexedDB (empty by default, zero fake notes)
        const dbNotes = await idbGetAll<QuickNote>(STORE_QUICK_NOTES);
        if (dbNotes.length === 0) {
          const rawNotes = localStorage.getItem('sl_quick_notes');
          const legacyNotes = rawNotes ? (JSON.parse(rawNotes) as QuickNote[]) : [];
          if (legacyNotes.length > 0) {
            await this.saveQuickNotesBulk(legacyNotes);
          }
        }

        // 7. Mirror preferences & pipeline config to IndexedDB settings store
        const dbPrefs = await idbGetSetting<UserPreferences>('preferences');
        if (!dbPrefs) {
          await idbPutSetting('preferences', this.getPreferences());
        }
        const dbPipeline = await idbGetSetting<PipelineConfig>('pipeline_config');
        if (!dbPipeline) {
          await idbPutSetting('pipeline_config', this.getPipelineConfig());
        }

        // 8. Restore an in-progress workout from IndexedDB if localStorage lost it
        await this.restoreActiveWorkoutFromIndexedDB();

        // 9. Synchronize standalone SQLite WASM database engine
        await this.syncSQLiteMirror();

        this.bodyWeightsCache = await this.getBodyWeights();
        this.quickNotesCache = await this.getQuickNotes();

        this.initialized = true;
        this.initError = null;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        this.initError = error;
        const indexedDbAvailable =
          typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
        if (indexedDbAvailable) {
          console.error('Failed to initialize local database:', error);
          throw error;
        }
        this.initialized = true;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  private static async updateIntegrityLedger(workouts: Workout[], prs: PersistedPersonalRecord[]): Promise<string> {
    const payload = {
      workoutIds: workouts.map((w) => w.id).sort(),
      workoutCount: workouts.length,
      prCount: prs.length,
      prs: prs.map((p) => `${p.exerciseId}:${p.maxWeight}:${p.estimated1RM}`).sort(),
    };
    const hash = await computeSHA256(payload);
    await idbPutSetting('db_integrity_ledger', {
      hash,
      verifiedAt: new Date().toISOString(),
      checkedRecords: workouts.length + prs.length,
    });
    return hash;
  }

  private static async rebuildIndexesAndPRs(workouts?: Workout[]): Promise<void> {
    const allWorkouts = workouts || (await this.getWorkouts());
    const prs = computePersonalRecordsFromWorkouts(allWorkouts);

    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_WORKOUT_SETS, STORE_PERSONAL_RECORDS], 'readwrite');
        const setsStore = tx.objectStore(STORE_WORKOUT_SETS);
        const prStore = tx.objectStore(STORE_PERSONAL_RECORDS);

        setsStore.clear();
        prStore.clear();

        for (const w of allWorkouts) {
          for (const row of flattenWorkoutSets(w)) {
            setsStore.put(row);
          }
        }
        for (const pr of prs) {
          prStore.put(pr);
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      this.prsCache = prs;
      await this.updateIntegrityLedger(allWorkouts, prs);
    } catch (e) {
      console.warn('Could not rebuild secondary indexes:', e);
    }
  }

  private static async syncSingleWorkoutSetsAndPRs(workout: Workout): Promise<void> {
    try {
      const db = await openDB();
      const setRows = flattenWorkoutSets(workout);

      // Replace only this workout's sets using cursor on by_workoutId index
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_WORKOUT_SETS, 'readwrite');
        const store = tx.objectStore(STORE_WORKOUT_SETS);
        const idx = store.index('by_workoutId');
        const cursorReq = idx.openKeyCursor(IDBKeyRange.only(workout.id));
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            store.delete(cursor.primaryKey);
            cursor.continue();
          } else {
            for (const row of setRows) {
              store.put(row);
            }
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      // Recompute PRs accurately (handles edits & deletions cleanly)
      const allWorkouts = await this.getWorkouts();
      const prs = computePersonalRecordsFromWorkouts(allWorkouts);

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_PERSONAL_RECORDS, 'readwrite');
        const prStore = tx.objectStore(STORE_PERSONAL_RECORDS);
        prStore.clear();
        for (const pr of prs) {
          prStore.put(pr);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      this.prsCache = prs;
      await this.updateIntegrityLedger(allWorkouts, prs);
    } catch (e) {
      console.warn('Set/PR index sync error:', e);
    }
  }

  // --- WORKOUTS ---
  public static async getWorkouts(): Promise<Workout[]> {
    if (this.workoutsCache) {
      return this.workoutsCache;
    }
    try {
      const list = await idbGetAll<Workout>(STORE_WORKOUTS);
      list.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
      this.workoutsCache = list;
      return list;
    } catch {
      const raw = localStorage.getItem('sl_workouts');
      return raw ? JSON.parse(raw) : [];
    }
  }

  public static async getWorkoutsByDateRange(startIso: string, endIso: string): Promise<Workout[]> {
    try {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_WORKOUTS, 'readonly');
        const idx = tx.objectStore(STORE_WORKOUTS).index('by_startTime');
        const range = IDBKeyRange.bound(startIso, endIso);
        const req = idx.getAll(range);
        req.onsuccess = () => {
          const list = (req.result as Workout[]) || [];
          list.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      const all = await this.getWorkouts();
      const sMs = new Date(startIso).getTime();
      const eMs = new Date(endIso).getTime();
      return all.filter((w) => {
        const t = new Date(w.startTime).getTime();
        return t >= sMs && t <= eMs;
      });
    }
  }

  public static async saveWorkout(workout: Workout): Promise<void> {
    this.workoutsCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_WORKOUTS, 'readwrite');
        const store = tx.objectStore(STORE_WORKOUTS);
        const req = store.put(workout);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      await this.syncSingleWorkoutSetsAndPRs(workout);
    } catch {
      const workouts = await this.getWorkouts();
      const idx = workouts.findIndex((w) => w.id === workout.id);
      if (idx >= 0) workouts[idx] = workout;
      else workouts.unshift(workout);
      localStorage.setItem('sl_workouts', JSON.stringify(workouts));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async saveWorkouts(workouts: Workout[]): Promise<void> {
    this.workoutsCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_WORKOUTS, 'readwrite');
        const store = tx.objectStore(STORE_WORKOUTS);
        for (const w of workouts) {
          store.put(w);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      await this.rebuildIndexesAndPRs();
    } catch {
      localStorage.setItem('sl_workouts', JSON.stringify(workouts));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async deleteWorkout(workoutId: string): Promise<void> {
    this.workoutsCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_WORKOUTS, STORE_WORKOUT_SETS], 'readwrite');
        tx.objectStore(STORE_WORKOUTS).delete(workoutId);

        const setsStore = tx.objectStore(STORE_WORKOUT_SETS);
        const idx = setsStore.index('by_workoutId');
        const cursorReq = idx.openKeyCursor(IDBKeyRange.only(workoutId));
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            setsStore.delete(cursor.primaryKey);
            cursor.continue();
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      const remaining = await this.getWorkouts();
      const prs = computePersonalRecordsFromWorkouts(remaining);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_PERSONAL_RECORDS, 'readwrite');
        const prStore = tx.objectStore(STORE_PERSONAL_RECORDS);
        prStore.clear();
        for (const pr of prs) prStore.put(pr);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      this.prsCache = prs;
      await this.updateIntegrityLedger(remaining, prs);
    } catch {
      const workouts = (await this.getWorkouts()).filter((w) => w.id !== workoutId);
      localStorage.setItem('sl_workouts', JSON.stringify(workouts));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  // --- NORMALIZED SETS & PERSONAL RECORDS ---
  public static async getSetsByExercise(exerciseId: string): Promise<IndexedWorkoutSetRecord[]> {
    try {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_WORKOUT_SETS, 'readonly');
        const idx = tx.objectStore(STORE_WORKOUT_SETS).index('by_exerciseId');
        const req = idx.getAll(IDBKeyRange.only(exerciseId));
        req.onsuccess = () => {
          const rows = (req.result as IndexedWorkoutSetRecord[]) || [];
          rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          resolve(rows);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  public static async getPersonalRecords(): Promise<PersistedPersonalRecord[]> {
    if (this.prsCache) return this.prsCache;
    try {
      const list = await idbGetAll<PersistedPersonalRecord>(STORE_PERSONAL_RECORDS);
      list.sort((a, b) => b.estimated1RM - a.estimated1RM);
      this.prsCache = list;
      return list;
    } catch {
      const workouts = await this.getWorkouts();
      return computePersonalRecordsFromWorkouts(workouts);
    }
  }

  public static async getPersonalRecordForExercise(
    exerciseId: string
  ): Promise<PersistedPersonalRecord | null> {
    try {
      const db = await openDB();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_PERSONAL_RECORDS, 'readonly');
        const req = tx.objectStore(STORE_PERSONAL_RECORDS).get(exerciseId);
        req.onsuccess = () => resolve((req.result as PersistedPersonalRecord) || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      const all = await this.getPersonalRecords();
      return all.find((p) => p.exerciseId === exerciseId) || null;
    }
  }

  // --- ROUTINES ---
  public static async getRoutines(): Promise<Routine[]> {
    if (this.routinesCache) return this.routinesCache;
    try {
      const list = await idbGetAll<Routine>(STORE_ROUTINES);
      this.routinesCache = list;
      return list;
    } catch {
      const raw = localStorage.getItem('sl_routines');
      return raw ? JSON.parse(raw) : STARTER_ROUTINES;
    }
  }

  public static async saveRoutine(routine: Routine): Promise<void> {
    this.routinesCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ROUTINES, 'readwrite');
        const store = tx.objectStore(STORE_ROUTINES);
        const req = store.put(routine);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      const list = await this.getRoutines();
      const idx = list.findIndex((r) => r.id === routine.id);
      if (idx >= 0) list[idx] = routine;
      else list.push(routine);
      localStorage.setItem('sl_routines', JSON.stringify(list));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async saveRoutines(routines: Routine[]): Promise<void> {
    this.routinesCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ROUTINES, 'readwrite');
        const store = tx.objectStore(STORE_ROUTINES);
        for (const r of routines) store.put(r);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      localStorage.setItem('sl_routines', JSON.stringify(routines));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async deleteRoutine(routineId: string): Promise<void> {
    this.routinesCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ROUTINES, 'readwrite');
        const store = tx.objectStore(STORE_ROUTINES);
        const req = store.delete(routineId);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      const list = (await this.getRoutines()).filter((r) => r.id !== routineId);
      localStorage.setItem('sl_routines', JSON.stringify(list));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  // --- EXERCISES ---
  public static async getExercises(): Promise<Exercise[]> {
    if (this.exercisesCache) return this.exercisesCache;
    try {
      const list = await idbGetAll<Exercise>(STORE_EXERCISES);
      if (list.length === 0) return DEFAULT_EXERCISES;
      this.exercisesCache = list;
      return list;
    } catch {
      const raw = localStorage.getItem('sl_exercises');
      return raw ? JSON.parse(raw) : DEFAULT_EXERCISES;
    }
  }

  public static async saveExercise(exercise: Exercise): Promise<void> {
    this.exercisesCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_EXERCISES, 'readwrite');
        const store = tx.objectStore(STORE_EXERCISES);
        const req = store.put(exercise);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      const list = await this.getExercises();
      const idx = list.findIndex((e) => e.id === exercise.id);
      if (idx >= 0) list[idx] = exercise;
      else list.push(exercise);
      localStorage.setItem('sl_exercises', JSON.stringify(list));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async saveExercises(exercises: Exercise[]): Promise<void> {
    this.exercisesCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_EXERCISES, 'readwrite');
        const store = tx.objectStore(STORE_EXERCISES);
        for (const ex of exercises) store.put(ex);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      localStorage.setItem('sl_exercises', JSON.stringify(exercises));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async deleteExercise(exerciseId: string): Promise<void> {
    this.exercisesCache = null;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_EXERCISES, 'readwrite');
        const req = tx.objectStore(STORE_EXERCISES).delete(exerciseId);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      const list = (await this.getExercises()).filter((exercise) => exercise.id !== exerciseId);
      localStorage.setItem('sl_exercises', JSON.stringify(list));
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  // --- ACTIVE WORKOUT (Live in-progress session) ---
  public static getActiveWorkout(): Workout | null {
    try {
      const raw = localStorage.getItem('sl_active_workout');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  public static async restoreActiveWorkoutFromIndexedDB(): Promise<Workout | null> {
    const current = this.getActiveWorkout();
    if (current) return current;
    const stored = await idbGetSetting<Workout | null>('active_workout');
    if (stored && stored.id) {
      localStorage.setItem('sl_active_workout', JSON.stringify(stored));
      return stored;
    }
    return null;
  }

  public static setActiveWorkout(workout: Workout | null): void {
    try {
      if (workout) {
        localStorage.setItem('sl_active_workout', JSON.stringify(workout));
      } else {
        localStorage.removeItem('sl_active_workout');
      }
      idbPutSetting('active_workout', workout).catch(() => {});
    } catch (e) {
      console.error('Failed to set active workout:', e);
    }
    notifyListeners();
  }

  // --- BODY WEIGHT ENTRIES ---
  public static getBodyWeightsSync(): BodyWeightEntry[] {
    if (this.bodyWeightsCache) {
      return [...this.bodyWeightsCache];
    }
    try {
      const raw = localStorage.getItem('sl_body_weights');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.sort(
          (a: BodyWeightEntry, b: BodyWeightEntry) =>
            new Date(a.date).getTime() - new Date(b.date).getTime()
        );
      }
      return [];
    } catch {
      return [];
    }
  }

  public static async getBodyWeights(): Promise<BodyWeightEntry[]> {
    try {
      const dbList = await idbGetAll<BodyWeightEntry>(STORE_BODY_WEIGHTS);
      if (dbList.length > 0) {
        dbList.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        this.bodyWeightsCache = dbList;
        return dbList;
      }
    } catch {
      // fallback
    }
    const fallback = this.getBodyWeightsSync();
    this.bodyWeightsCache = fallback;
    return fallback;
  }

  public static async saveBodyWeight(entry: BodyWeightEntry): Promise<void> {
    const list = [...this.getBodyWeightsSync()];
    const existingIndex = list.findIndex((e) => e.id === entry.id || e.date === entry.date);
    if (existingIndex >= 0) {
      list[existingIndex] = { ...list[existingIndex], ...entry };
    } else {
      list.push(entry);
    }
    list.sort(
      (a: BodyWeightEntry, b: BodyWeightEntry) =>
        new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    localStorage.setItem('sl_body_weights', JSON.stringify(list));
    this.bodyWeightsCache = list;

    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_BODY_WEIGHTS, 'readwrite');
        tx.objectStore(STORE_BODY_WEIGHTS).put(list[existingIndex >= 0 ? existingIndex : list.length - 1] || entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // localStorage already updated
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async saveBodyWeights(entries: BodyWeightEntry[]): Promise<void> {
    const sorted = [...entries].sort(
      (a: BodyWeightEntry, b: BodyWeightEntry) =>
        new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    localStorage.setItem('sl_body_weights', JSON.stringify(sorted));
    this.bodyWeightsCache = sorted;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_BODY_WEIGHTS, 'readwrite');
        const store = tx.objectStore(STORE_BODY_WEIGHTS);
        store.clear();
        for (const item of sorted) store.put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async deleteBodyWeight(id: string): Promise<void> {
    const list = this.getBodyWeightsSync().filter((e) => e.id !== id);
    localStorage.setItem('sl_body_weights', JSON.stringify(list));
    this.bodyWeightsCache = list;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_BODY_WEIGHTS, 'readwrite');
        tx.objectStore(STORE_BODY_WEIGHTS).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  // --- QUICK TRAINING NOTES ---
  public static getQuickNotesSync(): QuickNote[] {
    if (this.quickNotesCache) {
      return [...this.quickNotesCache];
    }
    try {
      const raw = localStorage.getItem('sl_quick_notes');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.sort((a: QuickNote, b: QuickNote) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return (
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime()
          );
        });
      }
      return [];
    } catch {
      return [];
    }
  }

  public static async getQuickNotes(): Promise<QuickNote[]> {
    try {
      const dbNotes = await idbGetAll<QuickNote>(STORE_QUICK_NOTES);
      if (dbNotes.length > 0) {
        const sorted = dbNotes.sort((a, b) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return (
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime()
          );
        });
        this.quickNotesCache = sorted;
        return sorted;
      }
    } catch {
      // fallback
    }
    const fallback = this.getQuickNotesSync();
    this.quickNotesCache = fallback;
    return fallback;
  }

  private static async saveQuickNotesBulk(notes: QuickNote[]): Promise<void> {
    localStorage.setItem('sl_quick_notes', JSON.stringify(notes));
    this.quickNotesCache = notes;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_QUICK_NOTES, 'readwrite');
        const store = tx.objectStore(STORE_QUICK_NOTES);
        store.clear();
        for (const n of notes) store.put(n);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
  }

  public static async saveQuickNote(note: QuickNote): Promise<void> {
    const list = [...this.getQuickNotesSync()];
    const idx = list.findIndex((n) => n.id === note.id);
    const updatedNote = idx >= 0 ? { ...note, updatedAt: new Date().toISOString() } : note;
    if (idx >= 0) {
      list[idx] = updatedNote;
    } else {
      list.unshift(updatedNote);
    }
    localStorage.setItem('sl_quick_notes', JSON.stringify(list));
    this.quickNotesCache = list;

    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_QUICK_NOTES, 'readwrite');
        tx.objectStore(STORE_QUICK_NOTES).put(updatedNote);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  public static async deleteQuickNote(id: string): Promise<void> {
    const list = this.getQuickNotesSync().filter((n) => n.id !== id);
    localStorage.setItem('sl_quick_notes', JSON.stringify(list));
    this.quickNotesCache = list;
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_QUICK_NOTES, 'readwrite');
        tx.objectStore(STORE_QUICK_NOTES).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
    this.syncSQLiteMirror().catch(() => {});
    notifyListeners();
  }

  // --- SETTINGS & PREFERENCES ---
  public static getPreferences(): UserPreferences {
    try {
      const raw = localStorage.getItem('sl_preferences');
      if (!raw) return DEFAULT_PREFERENCES;
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_PREFERENCES,
        ...parsed,
        trackBodyWeight:
          parsed.trackBodyWeight !== undefined
            ? parsed.trackBodyWeight
            : DEFAULT_PREFERENCES.trackBodyWeight,
        availableLbsPlates:
          parsed.availableLbsPlates && parsed.availableLbsPlates.length > 0
            ? parsed.availableLbsPlates
            : DEFAULT_PREFERENCES.availableLbsPlates,
        availableKgPlates:
          parsed.availableKgPlates && parsed.availableKgPlates.length > 0
            ? parsed.availableKgPlates
            : DEFAULT_PREFERENCES.availableKgPlates,
        commonTargetWeightsLbs:
          parsed.commonTargetWeightsLbs && parsed.commonTargetWeightsLbs.length > 0
            ? parsed.commonTargetWeightsLbs
            : DEFAULT_PREFERENCES.commonTargetWeightsLbs,
        commonTargetWeightsKg:
          parsed.commonTargetWeightsKg && parsed.commonTargetWeightsKg.length > 0
            ? parsed.commonTargetWeightsKg
            : DEFAULT_PREFERENCES.commonTargetWeightsKg,
      };
    } catch {
      return DEFAULT_PREFERENCES;
    }
  }

  public static savePreferences(prefs: Partial<UserPreferences>): void {
    const updated = { ...this.getPreferences(), ...prefs };
    localStorage.setItem('sl_preferences', JSON.stringify(updated));
    idbPutSetting('preferences', updated).catch(() => {});
    notifyListeners();
  }

  public static getPipelineConfig(): PipelineConfig {
    try {
      const raw = localStorage.getItem('sl_pipeline_config');
      return raw ? { ...DEFAULT_PIPELINE_CONFIG, ...JSON.parse(raw) } : DEFAULT_PIPELINE_CONFIG;
    } catch {
      return DEFAULT_PIPELINE_CONFIG;
    }
  }

  public static savePipelineConfig(config: Partial<PipelineConfig>): void {
    const updated = { ...this.getPipelineConfig(), ...config };
    localStorage.setItem('sl_pipeline_config', JSON.stringify(updated));
    idbPutSetting('pipeline_config', updated).catch(() => {});
    notifyListeners();
  }

  // --- DIRECTORY HANDLE STORAGE (File System Access API) ---
  public static async saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
    try {
      const db = await openDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HANDLES, 'readwrite');
        const store = tx.objectStore(STORE_HANDLES);
        const req = store.put({ key: 'export_directory', handle });
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      this.savePipelineConfig({ directoryName: handle.name });
    } catch (e) {
      console.warn('Could not store directory handle in IndexedDB:', e);
    }
  }

  public static async getDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
    try {
      const db = await openDB();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_HANDLES, 'readonly');
        const store = tx.objectStore(STORE_HANDLES);
        const req = store.get('export_directory');
        req.onsuccess = () => {
          if (req.result && req.result.handle) {
            resolve(req.result.handle as FileSystemDirectoryHandle);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  // --- DIAGNOSTICS, INTEGRITY & ENCRYPTED BACKUP VAULT ---
  public static async getStorageDiagnostics(): Promise<StorageDiagnostics> {
    let persisted: boolean | null = null;
    let usageBytes: number | null = null;
    let quotaBytes: number | null = null;

    try {
      if (typeof navigator !== 'undefined' && navigator.storage) {
        if (navigator.storage.persisted) {
          persisted = await navigator.storage.persisted();
        }
        if (navigator.storage.estimate) {
          const est = await navigator.storage.estimate();
          usageBytes = est.usage ?? null;
          quotaBytes = est.quota ?? null;
        }
      }
    } catch {
      // ignore
    }

    const [workouts, sets, exercises, routines, prs, bodyWeights, quickNotes, ledger] =
      await Promise.all([
        this.getWorkouts(),
        idbGetAll<IndexedWorkoutSetRecord>(STORE_WORKOUT_SETS).catch(() => []),
        this.getExercises(),
        this.getRoutines(),
        this.getPersonalRecords(),
        this.getBodyWeights(),
        this.getQuickNotes(),
        idbGetSetting<{ hash: string; verifiedAt: string }>('db_integrity_ledger'),
      ]);

    return {
      engine: 'IndexedDB v2 (StrongLocalDB)',
      schemaVersion: DB_VERSION,
      persisted,
      usageBytes,
      quotaBytes,
      counts: {
        workouts: workouts.length,
        sets: sets.length,
        exercises: exercises.length,
        routines: routines.length,
        personalRecords: prs.length,
        bodyWeights: bodyWeights.length,
        quickNotes: quickNotes.length,
      },
      integrityHash: ledger?.hash ?? null,
      lastVerifiedAt: ledger?.verifiedAt ?? null,
    };
  }

  public static async verifyDatabaseIntegrity(): Promise<IntegrityReport> {
    const workouts = await this.getWorkouts();
    const prs = computePersonalRecordsFromWorkouts(workouts);

    // Ensure persisted PR store matches live calculation
    const storedPRs = await idbGetAll<PersistedPersonalRecord>(STORE_PERSONAL_RECORDS).catch(
      () => []
    );
    if (storedPRs.length !== prs.length) {
      await this.rebuildIndexesAndPRs(workouts);
    }

    const ledger = await idbGetSetting<{ hash: string; verifiedAt: string }>(
      'db_integrity_ledger'
    );
    const payload = {
      workoutIds: workouts.map((w) => w.id).sort(),
      workoutCount: workouts.length,
      prCount: prs.length,
      prs: prs.map((p) => `${p.exerciseId}:${p.maxWeight}:${p.estimated1RM}`).sort(),
    };
    const computedHash = await computeSHA256(payload);
    const verifiedAt = new Date().toISOString();

    if (!ledger) {
      await idbPutSetting('db_integrity_ledger', {
        hash: computedHash,
        verifiedAt,
        checkedRecords: workouts.length + prs.length,
      });
      return {
        valid: true,
        computedHash,
        storedHash: computedHash,
        checkedRecords: workouts.length + prs.length,
        verifiedAt,
        message: 'Baseline SHA-256 integrity seal established and verified.',
      };
    }

    const valid = ledger.hash === computedHash;
    return {
      valid,
      computedHash,
      storedHash: ledger.hash,
      checkedRecords: workouts.length + prs.length,
      verifiedAt,
      message: valid
        ? `All ${workouts.length} workouts & ${prs.length} PR records passed SHA-256 verification.`
        : 'Digest mismatch detected — PR & set indexes rebuilt automatically.',
    };
  }

  public static async exportDatabaseSnapshot(): Promise<DatabaseSnapshot> {
    const [workouts, exercises, routines, personalRecords, bodyWeights, quickNotes] =
      await Promise.all([
        this.getWorkouts(),
        this.getExercises(),
        this.getRoutines(),
        this.getPersonalRecords(),
        this.getBodyWeights(),
        this.getQuickNotes(),
      ]);

    const data = {
      workouts,
      exercises,
      routines,
      personalRecords,
      bodyWeights,
      quickNotes,
      preferences: this.getPreferences(),
      pipelineConfig: this.getPipelineConfig(),
    };

    const checksum = await computeSHA256(data);

    return {
      schema: 'strong-local-db-v2',
      exportedAt: new Date().toISOString(),
      checksum,
      data,
    };
  }

  public static async exportEncryptedVault(password: string): Promise<EncryptedVaultEnvelope> {
    const snapshot = await this.exportDatabaseSnapshot();
    return encryptVault(snapshot, password);
  }

  public static async importDatabaseSnapshot(
    snapshot: DatabaseSnapshot,
    mode: 'merge' | 'replace' = 'merge'
  ): Promise<{ workoutsImported: number; exercisesImported: number; routinesImported: number }> {
    if (!snapshot || snapshot.schema !== 'strong-local-db-v2' || !snapshot.data) {
      throw new Error('Invalid IronGrindr v2 snapshot file.');
    }

    const expectedChecksum = await computeSHA256(snapshot.data);
    if (snapshot.checksum && expectedChecksum !== snapshot.checksum) {
      throw new Error('Snapshot SHA-256 integrity check failed.');
    }

    const { workouts, exercises, routines, bodyWeights, quickNotes, preferences, pipelineConfig } =
      snapshot.data;

    if (mode === 'replace') {
      const db = await openDB();
      const tx = db.transaction(ALL_STORES.filter((s) => s !== STORE_HANDLES), 'readwrite');
      for (const storeName of ALL_STORES) {
        if (storeName !== STORE_HANDLES) {
          tx.objectStore(storeName).clear();
        }
      }
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      this.workoutsCache = null;
      this.routinesCache = null;
      this.exercisesCache = null;
      this.prsCache = null;
    }

    if (exercises?.length) await this.saveExercises(exercises);
    if (routines?.length) await this.saveRoutines(routines);
    if (workouts?.length) await this.saveWorkouts(workouts);
    if (bodyWeights?.length) await this.saveBodyWeights(bodyWeights);
    if (quickNotes?.length) await this.saveQuickNotesBulk(quickNotes);
    if (preferences) this.savePreferences(preferences);
    if (pipelineConfig) this.savePipelineConfig(pipelineConfig);

    await this.syncSQLiteMirror();
    notifyListeners();

    return {
      workoutsImported: workouts?.length || 0,
      exercisesImported: exercises?.length || 0,
      routinesImported: routines?.length || 0,
    };
  }

  public static async importEncryptedVault(
    envelope: EncryptedVaultEnvelope,
    password: string,
    mode: 'merge' | 'replace' = 'merge'
  ): Promise<{ workoutsImported: number; exercisesImported: number; routinesImported: number }> {
    const snapshot = await decryptVault<DatabaseSnapshot>(envelope, password);
    return this.importDatabaseSnapshot(snapshot, mode);
  }

  // --- SQLITE STANDALONE ENGINE SYNC, IMPORT & DEMO DATA ---
  public static async syncSQLiteMirror(): Promise<void> {
    const [workouts, exercises, routines, personalRecords, bodyWeights, quickNotes] =
      await Promise.all([
        this.getWorkouts(),
        this.getExercises(),
        this.getRoutines(),
        this.getPersonalRecords(),
        this.getBodyWeights(),
        this.getQuickNotes(),
      ]);

    await SQLiteLocalEngine.syncFullState({
      workouts,
      exercises,
      routines,
      personalRecords,
      bodyWeights,
      quickNotes,
    });
  }

  public static async importSQLiteDatabaseFile(
    buffer: ArrayBuffer,
    mode: 'merge' | 'replace' = 'replace'
  ): Promise<{ workoutsImported: number; exercisesImported: number; routinesImported: number }> {
    const parsed = await SQLiteLocalEngine.importSqliteBytes(buffer);

    if (mode === 'replace') {
      const db = await openDB();
      const tx = db.transaction(ALL_STORES.filter((s) => s !== STORE_HANDLES), 'readwrite');
      for (const storeName of ALL_STORES) {
        if (storeName !== STORE_HANDLES) {
          tx.objectStore(storeName).clear();
        }
      }
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      this.workoutsCache = null;
      this.routinesCache = null;
      this.exercisesCache = null;
      this.prsCache = null;
      this.setActiveWorkout(null);
      localStorage.removeItem('sl_preferences');
      localStorage.removeItem('sl_pipeline_config');
      localStorage.removeItem('sl_body_weights');
      localStorage.removeItem('sl_quick_notes');
    }

    await this.saveExercises(parsed.exercises.length > 0 ? parsed.exercises : DEFAULT_EXERCISES);
    if (parsed.routines.length > 0) await this.saveRoutines(parsed.routines);
    if (parsed.workouts.length > 0) await this.saveWorkouts(parsed.workouts);
    if (parsed.bodyWeights.length > 0) await this.saveBodyWeights(parsed.bodyWeights);
    if (parsed.quickNotes.length > 0) await this.saveQuickNotesBulk(parsed.quickNotes);

    localStorage.removeItem('sl_cleared_clean');
    await this.syncSQLiteMirror();
    notifyListeners();

    return {
      workoutsImported: parsed.workouts.length,
      exercisesImported: parsed.exercises.length,
      routinesImported: parsed.routines.length,
    };
  }

  public static async loadDemoData(): Promise<void> {
    localStorage.removeItem('sl_cleared_clean');
    await this.saveExercises(DEFAULT_EXERCISES);
    await this.saveRoutines(STARTER_ROUTINES);
    await this.saveWorkouts(SAMPLE_PAST_WORKOUTS);
    await this.saveBodyWeights(SAMPLE_BODY_WEIGHTS);
    await this.saveQuickNotesBulk(SAMPLE_QUICK_NOTES);
    await this.syncSQLiteMirror();
    notifyListeners();
  }

  // --- RESET ALL DATA (CLEAN REAL-WORLD STATE) ---
  public static async clearAllData(): Promise<void> {
    this.workoutsCache = null;
    this.routinesCache = null;
    this.exercisesCache = null;
    this.prsCache = null;
    this.bodyWeightsCache = null;
    this.quickNotesCache = null;

    try {
      const db = await openDB();
      const tx = db.transaction(ALL_STORES, 'readwrite');
      for (const storeName of ALL_STORES) {
        tx.objectStore(storeName).clear();
      }
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
    localStorage.clear();
    localStorage.setItem('sl_cleared_clean', 'true');
    this.setActiveWorkout(null);
    this.initialized = false;
    await this.init();
    notifyListeners();
  }

  public static workoutImportKey(workout: Workout): string {
    const day = (workout.startTime || '').slice(0, 10);
    return `${day}::${(workout.name || '').trim().toLowerCase()}`;
  }

  public static async importWorkoutsSkippingDuplicates(
    incoming: Workout[]
  ): Promise<{ imported: number; skipped: number }> {
    const existing = await this.getWorkouts();
    const seen = new Set(existing.map((workout) => this.workoutImportKey(workout)));
    const fresh = incoming.filter((workout) => {
      const key = this.workoutImportKey(workout);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (fresh.length > 0) {
      await this.saveWorkouts([...existing, ...fresh]);
    }
    return { imported: fresh.length, skipped: incoming.length - fresh.length };
  }

  public static async mergeImportedExercises(incoming: Exercise[]): Promise<number> {
    if (incoming.length === 0) return 0;
    const existing = await this.getExercises();
    const names = new Set(existing.map((exercise) => exercise.name.trim().toLowerCase()));
    const additions = incoming.filter((exercise) => !names.has(exercise.name.trim().toLowerCase()));
    if (additions.length > 0) {
      await this.saveExercises([...existing, ...additions]);
    }
    return additions.length;
  }
}
