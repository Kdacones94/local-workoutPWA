export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Cardio'
  | 'Full Body'
  | 'Other';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Machine'
  | 'Cable'
  | 'Bodyweight'
  | 'Smith Machine'
  | 'Kettlebell'
  | 'Bands'
  | 'Other';

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

export interface Exercise {
  id: string;
  name: string;
  category: MuscleGroup;
  equipment: EquipmentType;
  notes?: string;
  isCustom?: boolean;
  defaultRestSeconds?: number;
}

export interface WorkoutSet {
  id: string;
  type: SetType;
  weight: number;
  reps: number;
  rpe?: number;
  distance?: number;
  seconds?: number;
  completed: boolean;
  notes?: string;
  previousWeight?: number;
  previousReps?: number;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  exerciseName: string;
  category: MuscleGroup;
  notes?: string;
  supersetId?: string;
  sets: WorkoutSet[];
}

export interface Workout {
  id: string;
  name: string;
  startTime: string; // ISO string
  endTime?: string; // ISO string
  durationSeconds: number;
  notes?: string;
  mood?: string;
  energyLevel?: 'High' | 'Normal' | 'Fatigued' | 'PR Day' | 'Sore';
  exercises: WorkoutExercise[];
  routineId?: string;
  supersetRestTimers?: Record<string, number>;
  supersetRestModes?: Record<string, 'round' | 'set'>;
}

export interface RoutineExerciseTemplate {
  exerciseId: string;
  exerciseName: string;
  category: MuscleGroup;
  defaultSets: {
    type: SetType;
    weight: number;
    reps: number;
  }[];
  notes?: string;
  supersetId?: string;
}

export interface Routine {
  id: string;
  name: string;
  folder?: string;
  notes?: string;
  exercises: RoutineExerciseTemplate[];
  lastPerformed?: string;
  supersetRestTimers?: Record<string, number>;
}

export interface PipelineConfig {
  enabled: boolean;
  schedule: 'Sunday' | 'Monday' | 'EveryWorkout' | 'Daily';
  lastExportDate: string | null;
  includeJsonSchema: boolean;
  includeSummaryMetrics: boolean;
  autoPromptWeekly: boolean;
  directoryName: string | null;
}

export interface UserPreferences {
  weightUnit: 'lbs' | 'kg';
  defaultRestSeconds: number;
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  keepScreenAwake: boolean;
  timerAutostart: boolean;
  availableLbsPlates?: number[];
  availableKgPlates?: number[];
  customBarWeight?: number;
  commonTargetWeightsLbs?: number[];
  commonTargetWeightsKg?: number[];
  trackBodyWeight?: boolean;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weight: number;
  unit: 'lbs' | 'kg';
  notes?: string;
  createdAt?: string; // ISO
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  maxWeight: number;
  maxVolume: number;
  estimated1RM: number;
  bestSet: {
    weight: number;
    reps: number;
    date: string;
  };
}

export type QuickNoteCategory = 'General' | 'Goal' | 'Form Cue' | 'Nutrition' | 'Reminder';

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  category: QuickNoteCategory;
  isPinned?: boolean;
  color?: 'sky' | 'emerald' | 'amber' | 'purple' | 'rose';
  createdAt: string; // ISO
  updatedAt: string; // ISO
}
