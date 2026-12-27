import { Workout, WorkoutSet } from '../types';

export function calculate1RMEpley(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30));
}

export function calculate1RMBrzycki(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  if (reps >= 37) return Math.round(weight * 1.5);
  return Math.round(weight * (36 / (37 - reps)));
}

export function calculateEstimated1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  const epley = calculate1RMEpley(weight, reps);
  const brzycki = calculate1RMBrzycki(weight, reps);
  return Math.round((epley + brzycki) / 2);
}

export function lbsToKg(lbs: number): number {
  return Math.round(lbs * 0.45359237 * 10) / 10;
}

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462262 * 10) / 10;
}

export function convertWeight(weight: number, fromUnit: 'lbs' | 'kg', toUnit: 'lbs' | 'kg'): number {
  if (fromUnit === toUnit) return weight;
  return fromUnit === 'lbs' ? lbsToKg(weight) : kgToLbs(weight);
}

export interface PlateResult {
  plateWeight: number;
  countEachSide: number;
  color: string;
}

export interface PlateCalculation {
  targetWeight: number;
  barWeight: number;
  weightPerSide: number;
  platesEachSide: PlateResult[];
  remainder: number;
}

export const LBS_PLATES: { weight: number; color: string }[] = [
  { weight: 45, color: '#0284c7' }, // Blue
  { weight: 35, color: '#f59e0b' }, // Amber
  { weight: 25, color: '#10b981' }, // Green
  { weight: 10, color: '#ffffff' }, // White
  { weight: 5, color: '#ef4444' },  // Red
  { weight: 2.5, color: '#a1a1aa' }, // Zinc
];

export const KG_PLATES: { weight: number; color: string }[] = [
  { weight: 25, color: '#ef4444' }, // Red
  { weight: 20, color: '#0284c7' }, // Blue
  { weight: 15, color: '#f59e0b' }, // Yellow
  { weight: 10, color: '#10b981' }, // Green
  { weight: 5, color: '#ffffff' },  // White
  { weight: 2.5, color: '#18181b' }, // Black
  { weight: 1.25, color: '#a1a1aa' }, // Silver
];

export function getPlateColor(weight: number, unit: 'lbs' | 'kg' = 'lbs'): string {
  if (unit === 'kg') {
    if (weight >= 25) return '#ef4444'; // Red
    if (weight >= 20) return '#0284c7'; // Blue
    if (weight >= 15) return '#f59e0b'; // Yellow
    if (weight >= 10) return '#10b981'; // Green
    if (weight >= 5) return '#ffffff';  // White
    if (weight >= 2.5) return '#18181b'; // Black
    if (weight >= 1.25) return '#a1a1aa'; // Silver
    if (weight >= 0.5) return '#71717a';  // Zinc
    return '#52525b';
  } else {
    if (weight >= 55) return '#dc2626'; // Deep Red
    if (weight >= 45) return '#0284c7'; // Blue
    if (weight >= 35) return '#f59e0b'; // Amber
    if (weight >= 25) return '#10b981'; // Green
    if (weight >= 15) return '#8b5cf6'; // Purple
    if (weight >= 10) return '#ffffff'; // White
    if (weight >= 5) return '#ef4444';  // Red
    if (weight >= 2.5) return '#a1a1aa'; // Silver / Zinc
    if (weight >= 1.25) return '#71717a'; // Darker Zinc
    if (weight >= 0.5) return '#52525b';  // Microplate Charcoal
    return '#3f3f46';
  }
}

export function calculatePlates(
  targetWeight: number,
  unit: 'lbs' | 'kg' = 'lbs',
  customBarWeight?: number,
  customPlates?: number[]
): PlateCalculation {
  const barWeight = customBarWeight ?? (unit === 'lbs' ? 45 : 20);

  let plateDefs: { weight: number; color: string }[];
  if (customPlates && customPlates.length > 0) {
    const sorted = [...customPlates]
      .filter((p) => typeof p === 'number' && p > 0)
      .sort((a, b) => b - a);
    plateDefs = sorted.map((w) => ({
      weight: w,
      color: getPlateColor(w, unit),
    }));
  } else {
    plateDefs = unit === 'lbs' ? LBS_PLATES : KG_PLATES;
  }

  if (targetWeight <= barWeight) {
    return {
      targetWeight,
      barWeight,
      weightPerSide: 0,
      platesEachSide: [],
      remainder: 0,
    };
  }

  let weightToDistribute = (targetWeight - barWeight) / 2;
  const platesEachSide: PlateResult[] = [];

  for (const plate of plateDefs) {
    const count = Math.floor(weightToDistribute / plate.weight);
    if (count > 0) {
      platesEachSide.push({
        plateWeight: plate.weight,
        countEachSide: count,
        color: plate.color,
      });
      weightToDistribute -= count * plate.weight;
    }
  }

  return {
    targetWeight,
    barWeight,
    weightPerSide: (targetWeight - barWeight) / 2,
    platesEachSide,
    remainder: Math.round(weightToDistribute * 2 * 10) / 10,
  };
}

export function calculateWorkoutVolume(workout: Workout, excludeWarmup: boolean = false): number {
  let totalVolume = 0;
  for (const exercise of workout.exercises) {
    for (const set of exercise.sets) {
      if (set.completed && set.weight > 0 && set.reps > 0) {
        if (excludeWarmup && set.type === 'warmup') {
          continue;
        }
        totalVolume += set.weight * set.reps;
      }
    }
  }
  return Math.round(totalVolume);
}

export function calculateWorkingVolume(workout: Workout): number {
  return calculateWorkoutVolume(workout, true);
}

export function calculateTotalCompletedSets(workout: Workout): number {
  let count = 0;
  for (const exercise of workout.exercises) {
    for (const set of exercise.sets) {
      if (set.completed) count++;
    }
  }
  return count;
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
}

export function formatTimeDigital(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(secs)}`;
  }
  return `${pad(minutes)}:${pad(secs)}`;
}

/**
 * Calculates estimated calorie expenditure from workout volume, duration, and sets
 */
export function calculateEstimatedCalories(workout: Workout): number {
  const durationMins = Math.max(1, (workout.durationSeconds || 3600) / 60);
  const volume = calculateWorkingVolume(workout);
  const setsCount = calculateTotalCompletedSets(workout);

  // Strength training base burn (~5.5 kcal / min)
  let baseCalories = durationMins * 5.2;

  // Mechanical work bonus based on total volume lifted
  const volumeBonus = (volume / 1000) * 1.8;

  // High intensity sets bonus
  const highIntensityBonus = setsCount * 1.5;

  const total = Math.round(baseCalories + volumeBonus + highIntensityBonus);
  return Math.min(1200, Math.max(45, total));
}

export interface TimeframeDataPoint {
  key: string;
  label: string;
  volume: number;
  calories: number;
  durationMinutes: number;
  workoutCount: number;
  date: Date;
}

/**
 * Aggregates workouts by Weekly, Monthly, or Yearly timeframes
 */
export function aggregateTimeframeAnalytics(
  workouts: Workout[],
  timeframe: 'weekly' | 'monthly' | 'yearly',
  excludeWarmup: boolean = true
): TimeframeDataPoint[] {
  const map = new Map<string, TimeframeDataPoint>();
  const now = new Date();

  // Determine span:
  // Weekly: past 8 weeks
  // Monthly: past 6 months
  // Yearly: past 3 years (or all past years)

  workouts.forEach((w) => {
    const d = new Date(w.startTime);
    let key = '';
    let label = '';

    if (timeframe === 'weekly') {
      // ISO week format
      const oneJan = new Date(d.getFullYear(), 0, 1);
      const weekNum = Math.ceil(((d.getTime() - oneJan.getTime()) / 86400000 + oneJan.getDay() + 1) / 7);
      key = `${d.getFullYear()}-W${weekNum}`;
      label = `W${weekNum}`;
    } else if (timeframe === 'monthly') {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      key = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
      label = `${monthNames[d.getMonth()]}`;
    } else {
      key = `${d.getFullYear()}`;
      label = `${d.getFullYear()}`;
    }

    const vol = calculateWorkoutVolume(w, excludeWarmup);
    const cal = calculateEstimatedCalories(w);
    const durMins = Math.round((w.durationSeconds || 0) / 60);

    if (!map.has(key)) {
      map.set(key, {
        key,
        label,
        volume: vol,
        calories: cal,
        durationMinutes: durMins,
        workoutCount: 1,
        date: d,
      });
    } else {
      const entry = map.get(key)!;
      entry.volume += vol;
      entry.calories += cal;
      entry.durationMinutes += durMins;
      entry.workoutCount += 1;
      if (d > entry.date) entry.date = d;
    }
  });

  const list = Array.from(map.values());
  list.sort((a, b) => a.key.localeCompare(b.key));
  return list;
}

export interface MuscleHeatmapItem {
  muscle: string;
  category: string;
  setsLast30Days: number;
  volumeLast30Days: number;
  lastTrainedDaysAgo: number | null;
  intensityPercent: number; // 0 to 100
  status: 'Optimal' | 'High' | 'Moderate' | 'Light' | 'Resting';
  color: string;
}

/**
 * Calculates 30-day muscle activity heatmap for anatomical display
 */
export function getMuscleHeatmapData30Days(
  workouts: Workout[],
  excludeWarmup: boolean = true
): Record<string, MuscleHeatmapItem> {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const now = new Date();

  // Muscle targets to evaluate
  const TARGET_MUSCLES: { id: string; category: string }[] = [
    { id: 'Chest', category: 'Chest' },
    { id: 'Back', category: 'Back' },
    { id: 'Shoulders', category: 'Shoulders' },
    { id: 'Biceps', category: 'Arms' },
    { id: 'Triceps', category: 'Arms' },
    { id: 'Quads', category: 'Legs' },
    { id: 'Hamstrings', category: 'Legs' },
    { id: 'Calves', category: 'Legs' },
    { id: 'Core / Abs', category: 'Core' },
  ];

  const result: Record<string, MuscleHeatmapItem> = {};

  TARGET_MUSCLES.forEach((m) => {
    result[m.id] = {
      muscle: m.id,
      category: m.category,
      setsLast30Days: 0,
      volumeLast30Days: 0,
      lastTrainedDaysAgo: null,
      intensityPercent: 0,
      status: 'Resting',
      color: '#27272a',
    };
  });

  workouts.forEach((w) => {
    const workoutDate = new Date(w.startTime);
    if (workoutDate < thirtyDaysAgo) return;

    const diffDays = Math.floor((now.getTime() - workoutDate.getTime()) / (1000 * 3600 * 24));

    w.exercises.forEach((ex) => {
      const exName = ex.exerciseName.toLowerCase();
      const exCat = ex.category;

      // Identify targeted muscles
      const targets: string[] = [];
      if (exCat === 'Chest' || exName.includes('chest') || exName.includes('bench') || exName.includes('push up')) {
        targets.push('Chest');
        if (exName.includes('bench') || exName.includes('press') || exName.includes('dip')) targets.push('Triceps');
      }
      if (exCat === 'Back' || exName.includes('pull') || exName.includes('row') || exName.includes('lat') || exName.includes('deadlift')) {
        targets.push('Back');
        if (exName.includes('pull') || exName.includes('chin') || exName.includes('row')) targets.push('Biceps');
      }
      if (exCat === 'Shoulders' || exName.includes('shoulder') || exName.includes('press') && !exName.includes('bench') || exName.includes('lateral')) {
        targets.push('Shoulders');
        if (exName.includes('overhead') || exName.includes('military')) targets.push('Triceps');
      }
      if (exName.includes('bicep') || exName.includes('curl')) {
        targets.push('Biceps');
      }
      if (exName.includes('tricep') || exName.includes('skull') || exName.includes('pushdown')) {
        targets.push('Triceps');
      }
      if (exCat === 'Legs' || exName.includes('squat') || exName.includes('leg press') || exName.includes('lunge') || exName.includes('extension')) {
        targets.push('Quads');
      }
      if (exName.includes('romanian') || exName.includes('leg curl') || exName.includes('deadlift')) {
        targets.push('Hamstrings');
      }
      if (exName.includes('calf') || exName.includes('calves')) {
        targets.push('Calves');
      }
      if (exCat === 'Core' || exName.includes('plank') || exName.includes('crunch') || exName.includes('ab')) {
        targets.push('Core / Abs');
      }

      // If generic Legs category with no specific sub-match, assign Quads
      if (exCat === 'Legs' && targets.length === 0) targets.push('Quads', 'Hamstrings');
      if (exCat === 'Arms' && targets.length === 0) targets.push('Biceps', 'Triceps');

      // Accumulate sets and volume
      ex.sets.forEach((s) => {
        if (s.completed && s.weight >= 0 && s.reps > 0) {
          if (excludeWarmup && s.type === 'warmup') return;
          const vol = s.weight * s.reps;

          targets.forEach((targetMuscle) => {
            if (result[targetMuscle]) {
              result[targetMuscle].setsLast30Days += 1;
              result[targetMuscle].volumeLast30Days += vol;

              if (
                result[targetMuscle].lastTrainedDaysAgo === null ||
                diffDays < result[targetMuscle].lastTrainedDaysAgo!
              ) {
                result[targetMuscle].lastTrainedDaysAgo = diffDays;
              }
            }
          });
        }
      });
    });
  });

  // Calculate intensity percentages relative to normal monthly volume targets (~30-50 sets)
  Object.values(result).forEach((item) => {
    // Normal threshold for high volume is ~35 sets over 30 days
    const pct = Math.min(100, Math.round((item.setsLast30Days / 35) * 100));
    item.intensityPercent = pct;

    if (pct >= 80) {
      item.status = 'Optimal';
      item.color = '#34d399'; // Mint Emerald
    } else if (pct >= 50) {
      item.status = 'High';
      item.color = '#10b981'; // Emerald
    } else if (pct >= 25) {
      item.status = 'Moderate';
      item.color = '#059669'; // Deep Forest
    } else if (pct > 0) {
      item.status = 'Light';
      item.color = '#f59e0b'; // Amber
    } else {
      item.status = 'Resting';
      item.color = '#3f3f46'; // Muted zinc
    }
  });

  return result;
}

export interface ExerciseSessionPoint {
  date: string;
  workoutName: string;
  maxWeight: number;
  maxReps: number;
  estimated1RM: number;
  totalVolume: number;
}

/**
 * Returns up to maxSessions (default 5) chronologically ordered session performances
 * for an exercise, ideal for inline sparklines and micro-trend analysis.
 */
export function getExerciseSessionHistory(
  workouts: Workout[],
  exerciseId: string,
  exerciseName?: string,
  maxSessions: number = 5
): ExerciseSessionPoint[] {
  // Sort workouts chronologically ascending (oldest first so line renders left-to-right)
  const chronological = [...workouts].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  const points: ExerciseSessionPoint[] = [];

  for (const w of chronological) {
    const match = w.exercises.find(
      (e) => e.exerciseId === exerciseId || (exerciseName && e.exerciseName.toLowerCase() === exerciseName.toLowerCase())
    );
    if (!match) continue;

    const completedSets = match.sets.filter((s) => s.completed && (s.weight > 0 || s.reps > 0));
    if (completedSets.length === 0) continue;

    let bestSet = completedSets[0];
    let best1RM = calculateEstimated1RM(bestSet.weight, bestSet.reps);
    let sessionVolume = 0;

    for (const s of completedSets) {
      const e1rm = calculateEstimated1RM(s.weight, s.reps);
      if (e1rm > best1RM || (e1rm === best1RM && s.weight > bestSet.weight)) {
        best1RM = e1rm;
        bestSet = s;
      }
      if (s.type !== 'warmup' && s.weight > 0 && s.reps > 0) {
        sessionVolume += s.weight * s.reps;
      }
    }

    points.push({
      date: w.startTime,
      workoutName: w.name,
      maxWeight: bestSet.weight,
      maxReps: bestSet.reps,
      estimated1RM: best1RM,
      totalVolume: sessionVolume,
    });
  }

  return points.slice(-maxSessions);
}
