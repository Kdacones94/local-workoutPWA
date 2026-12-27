import { Workout, WorkoutSet } from '../types';

export interface ActiveSetSchema {
  exercise_id: number;
  set_order: number;
  weight: number | null;
  weight_unit: string;
  reps: number | null;
  distance: number | null;
  distance_unit: string | null;
  duration: string | null;
  rest_timer: string | null;
  rpe: number | null;
  superset_id: string | null;
  superset_rest_seconds: number | null;
  is_warmup: boolean;
  completed: boolean;
  notes: string | null;
}

export interface SaveStateRequest {
  user_id: string;
  routine_id: number | null;
  workout_name: string;
  start_time: string;
  sets: ActiveSetSchema[];
  notes: string | null;
}

export interface CompleteWorkoutRequest {
  user_id: string;
  workout_name: string;
  date: string;
  day_of_week?: string;
  notes: string | null;
  sets: ActiveSetSchema[];
}

export class BackendSyncService {
  private static companionAvailable = false;
  private static probeInFlight: Promise<boolean> | null = null;

  private static getEnvValue(key: string): string | undefined {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return metaEnv?.[key];
  }

  public static isSyncEnabled(): boolean {
    const flag = this.getEnvValue('VITE_ENABLE_COMPANION_SYNC');
    if (flag === 'true') return true;
    if (typeof window !== 'undefined' && localStorage.getItem('sl_backend_url')) return true;
    return false;
  }

  public static getBaseUrl(): string {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('sl_backend_url');
      if (stored) return stored.replace(/\/$/, '');
    }
    if (!this.isSyncEnabled()) return '';
    const envBase = this.getEnvValue('VITE_API_BASE_URL');
    if (envBase) return envBase.trim().replace(/\/$/, '');
    return '';
  }

  public static setBaseUrl(url: string) {
    if (typeof window !== 'undefined') {
      const trimmed = url.trim();
      if (trimmed) localStorage.setItem('sl_backend_url', trimmed);
      else localStorage.removeItem('sl_backend_url');
    }
    this.companionAvailable = false;
  }

  public static isCompanionAvailable(): boolean {
    return this.companionAvailable;
  }

  public static getNumericExerciseId(exerciseId: string, fallbackIndex: number): number {
    const digitsOnly = exerciseId.replace(/\D/g, '');
    if (digitsOnly.length > 0) {
      const parsed = parseInt(digitsOnly, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    let hash = 0;
    for (let i = 0; i < exerciseId.length; i++) {
      hash = (hash << 5) - hash + exerciseId.charCodeAt(i);
      hash |= 0;
    }
    return (Math.abs(hash) % 5000) + 1;
  }

  public static mapWorkoutToBackendSets(workout: Workout, unit: string = 'lbs'): ActiveSetSchema[] {
    const list: ActiveSetSchema[] = [];
    let order = 1;

    workout.exercises.forEach((ex, exIdx) => {
      const numExId = this.getNumericExerciseId(ex.exerciseId, exIdx + 1);
      const ssRest = ex.supersetId
        ? workout.supersetRestTimers?.[ex.supersetId] ?? 90
        : null;
      ex.sets.forEach((s) => {
        list.push({
          exercise_id: numExId,
          set_order: order++,
          weight: s.weight > 0 ? s.weight : null,
          weight_unit: unit,
          reps: s.reps > 0 ? s.reps : null,
          distance: s.distance ?? null,
          distance_unit: s.distance ? 'km' : null,
          duration: s.seconds ? `${s.seconds}s` : null,
          rest_timer: null,
          rpe: s.rpe ?? null,
          superset_id: ex.supersetId || null,
          superset_rest_seconds: ssRest,
          is_warmup: s.type === 'warmup',
          completed: s.completed,
          notes: ex.notes || null,
        });
      });
    });

    return list;
  }

  private static canSync(): boolean {
    return Boolean(this.getBaseUrl()) && this.companionAvailable;
  }

  /**
   * Probe the optional companion once. Never starts a poll loop.
   */
  public static async probeCompanion(): Promise<boolean> {
    const base = this.getBaseUrl();
    if (!base) {
      this.companionAvailable = false;
      return false;
    }
    if (this.probeInFlight) return this.probeInFlight;

    this.probeInFlight = (async () => {
      try {
        const res = await fetch(`${base}/api/health`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        this.companionAvailable = res.ok;
        return this.companionAvailable;
      } catch {
        this.companionAvailable = false;
        return false;
      } finally {
        this.probeInFlight = null;
      }
    })();

    return this.probeInFlight;
  }

  public static async syncDraftState(workout: Workout, unit: string = 'lbs'): Promise<boolean> {
    try {
      if (!this.canSync()) return true;

      const base = this.getBaseUrl();
      const payload: SaveStateRequest = {
        user_id: 'default_user',
        routine_id: workout.routineId ? parseInt(workout.routineId.replace(/\D/g, '') || '1', 10) : null,
        workout_name: workout.name,
        start_time: new Date(workout.startTime).toISOString(),
        sets: this.mapWorkoutToBackendSets(workout, unit),
        notes: workout.notes || null,
      };

      const res = await fetch(`${base}/api/state/active`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) this.companionAvailable = false;
      return res.ok;
    } catch {
      this.companionAvailable = false;
      return false;
    }
  }

  public static async discardDraftState(): Promise<boolean> {
    try {
      if (!this.canSync()) return true;

      const base = this.getBaseUrl();
      const res = await fetch(`${base}/api/state/active/default_user`, {
        method: 'DELETE',
      });
      if (!res.ok && res.status !== 404) this.companionAvailable = false;
      return res.ok || res.status === 404;
    } catch {
      this.companionAvailable = false;
      return false;
    }
  }

  public static async completeWorkout(workout: Workout, unit: string = 'lbs'): Promise<boolean> {
    try {
      if (!this.canSync()) return true;

      const base = this.getBaseUrl();
      const startDate = new Date(workout.startTime);
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      const payload: CompleteWorkoutRequest = {
        user_id: 'default_user',
        workout_name: workout.name,
        date: startDate.toISOString(),
        day_of_week: dayNames[startDate.getDay()],
        notes: workout.notes || null,
        sets: this.mapWorkoutToBackendSets(workout, unit),
      };

      const res = await fetch(`${base}/api/state/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) this.companionAvailable = false;
      return res.ok;
    } catch {
      this.companionAvailable = false;
      return false;
    }
  }

  public static async checkConnection(): Promise<{ connected: boolean; message: string }> {
    const base = this.getBaseUrl();
    if (!base) {
      this.companionAvailable = false;
      return {
        connected: false,
        message: 'Local-first SQLite WASM database active. Enter a companion URL only if you run the optional FastAPI server.',
      };
    }

    const available = await this.probeCompanion();
    if (available) {
      return { connected: true, message: `Connected to companion at ${base}` };
    }
    return {
      connected: false,
      message: `Companion at ${base} is not reachable. Workouts stay in the local SQLite database.`,
    };
  }
}
