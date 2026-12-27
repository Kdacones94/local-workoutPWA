import { MuscleGroup, SetType, Workout, WorkoutExercise, WorkoutSet } from '../types';

export interface CSVParseResult {
  success: boolean;
  workouts: Workout[];
  error?: string;
  stats: {
    workoutCount: number;
    exerciseCount: number;
    setCount: number;
    startDate?: string;
    endDate?: string;
  };
}

/**
 * Robust RFC 4180 compliant CSV line tokenizer
 */
export function parseCSVRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (insideQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote
          currentField += '"';
          i++;
        } else {
          // Closing quote
          insideQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((f) => f.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function parseDurationStringToSeconds(durationStr: string): number {
  if (!durationStr) return 3600; // default 1 hr

  // Check format: "1h 15m" or "45m"
  const hoursMatch = durationStr.match(/(\d+)\s*h/i);
  const minsMatch = durationStr.match(/(\d+)\s*m/i);
  const secsMatch = durationStr.match(/(\d+)\s*s/i);

  if (hoursMatch || minsMatch || secsMatch) {
    const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : 0;
    const mins = minsMatch ? parseInt(minsMatch[1], 10) : 0;
    const secs = secsMatch ? parseInt(secsMatch[1], 10) : 0;
    return hours * 3600 + mins * 60 + secs;
  }

  // Check format "HH:MM:SS" or "MM:SS"
  const colonParts = durationStr.split(':').map((p) => parseInt(p, 10));
  if (colonParts.length === 3 && !colonParts.some(isNaN)) {
    return colonParts[0] * 3600 + colonParts[1] * 60 + colonParts[2];
  }
  if (colonParts.length === 2 && !colonParts.some(isNaN)) {
    return colonParts[0] * 60 + colonParts[1];
  }

  // Pure number of seconds or minutes
  const num = parseFloat(durationStr);
  if (!isNaN(num)) {
    return num > 300 ? Math.round(num) : Math.round(num * 60);
  }

  return 3600;
}

export function detectSetType(orderStr: string, notesStr: string): SetType {
  const combined = `${orderStr} ${notesStr}`.toLowerCase();
  if (combined.includes('warmup') || combined.includes('warm up') || combined.includes('[w]') || orderStr.trim() === 'W') {
    return 'warmup';
  }
  if (combined.includes('drop') || combined.includes('dropset') || combined.includes('[d]') || orderStr.trim() === 'D') {
    return 'drop';
  }
  if (combined.includes('failure') || combined.includes('fail') || combined.includes('[f]') || orderStr.trim() === 'F') {
    return 'failure';
  }
  return 'normal';
}

export function guessMuscleCategory(exerciseName: string): MuscleGroup {
  const name = exerciseName.toLowerCase();
  if (name.includes('bench') || name.includes('chest') || name.includes('fly') || name.includes('push up') || name.includes('dip')) {
    return 'Chest';
  }
  if (name.includes('pull') || name.includes('row') || name.includes('lat') || name.includes('chin') || name.includes('deadlift')) {
    return 'Back';
  }
  if (name.includes('squat') || name.includes('leg') || name.includes('lunge') || name.includes('calf') || name.includes('press') && name.includes('leg')) {
    return 'Legs';
  }
  if (name.includes('shoulder') || name.includes('overhead') || name.includes('military') || name.includes('lateral') || name.includes('arnold')) {
    return 'Shoulders';
  }
  if (name.includes('curl') || name.includes('bicep') || name.includes('tricep') || name.includes('skull') || name.includes('pushdown')) {
    return 'Arms';
  }
  if (name.includes('crunch') || name.includes('plank') || name.includes('ab') || name.includes('twist') || name.includes('sit up')) {
    return 'Core';
  }
  if (name.includes('run') || name.includes('treadmill') || name.includes('cycle') || name.includes('bike') || name.includes('rowing')) {
    return 'Cardio';
  }
  return 'Other';
}

/**
 * Parses Strong CSV files into structured Workout objects
 */
export function importStrongCSV(csvContent: string): CSVParseResult {
  try {
    const rows = parseCSVRows(csvContent);
    if (rows.length < 2) {
      return {
        success: false,
        workouts: [],
        error: 'CSV file is empty or does not have data rows.',
        stats: { workoutCount: 0, exerciseCount: 0, setCount: 0 },
      };
    }

    const header = rows[0].map((h) => h.toLowerCase());

    const idxDate = header.findIndex((h) => h.includes('date'));
    const idxWorkout = header.findIndex((h) => h.includes('workout name') || h === 'workout');
    const idxDuration = header.findIndex((h) => h.includes('duration'));
    const idxExercise = header.findIndex((h) => h.includes('exercise name') || h === 'exercise');
    const idxSetOrder = header.findIndex((h) => h.includes('set order') || h === 'set');
    const idxWeight = header.findIndex((h) => h.includes('weight'));
    const idxReps = header.findIndex((h) => h.includes('reps'));
    const idxDistance = header.findIndex((h) => h.includes('distance'));
    const idxSeconds = header.findIndex((h) => h.includes('seconds'));
    const idxNotes = header.findIndex((h) => h === 'notes');
    const idxWorkoutNotes = header.findIndex((h) => h.includes('workout notes'));
    const idxRPE = header.findIndex((h) => h.includes('rpe'));

    if (idxDate === -1 || idxExercise === -1) {
      return {
        success: false,
        workouts: [],
        error: 'Invalid format: Missing required "Date" or "Exercise Name" columns.',
        stats: { workoutCount: 0, exerciseCount: 0, setCount: 0 },
      };
    }

    // Map: workoutKey -> Workout
    const workoutMap = new Map<string, Workout>();
    let totalSetCount = 0;
    const uniqueExercises = new Set<string>();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length <= idxDate) continue;

      const dateRaw = row[idxDate]?.trim();
      if (!dateRaw) continue;

      // Normalize date to standard ISO
      let isoDate: string;
      try {
        const d = new Date(dateRaw);
        isoDate = isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
      } catch {
        isoDate = new Date().toISOString();
      }

      const workoutName = (idxWorkout !== -1 && row[idxWorkout]?.trim()) || 'Imported Workout';
      const durationStr = idxDuration !== -1 ? row[idxDuration]?.trim() : '';
      const exerciseName = (idxExercise !== -1 && row[idxExercise]?.trim()) || 'Exercise';
      const setOrderStr = idxSetOrder !== -1 ? row[idxSetOrder]?.trim() : '1';
      const weightVal = idxWeight !== -1 ? parseFloat(row[idxWeight]) || 0 : 0;
      const repsVal = idxReps !== -1 ? parseInt(row[idxReps], 10) || 0 : 0;
      const distanceVal = idxDistance !== -1 ? parseFloat(row[idxDistance]) || 0 : 0;
      const secondsVal = idxSeconds !== -1 ? parseInt(row[idxSeconds], 10) || 0 : 0;
      const setNotes = idxNotes !== -1 ? row[idxNotes]?.trim() : '';
      const workoutNotes = idxWorkoutNotes !== -1 ? row[idxWorkoutNotes]?.trim() : '';
      const rpeVal = idxRPE !== -1 && row[idxRPE] ? parseFloat(row[idxRPE]) : undefined;

      uniqueExercises.add(exerciseName);

      // Workout grouping key by day and name
      const dayKey = dateRaw.split(' ')[0] + '_' + workoutName;

      let workout = workoutMap.get(dayKey);
      if (!workout) {
        const durationSecs = parseDurationStringToSeconds(durationStr);
        workout = {
          id: 'imported_' + Math.random().toString(36).substring(2, 9),
          name: workoutName,
          startTime: isoDate,
          endTime: new Date(new Date(isoDate).getTime() + durationSecs * 1000).toISOString(),
          durationSeconds: durationSecs,
          notes: workoutNotes,
          exercises: [],
        };
        workoutMap.set(dayKey, workout);
      }

      // Find or create exercise in workout
      let exerciseEntry = workout.exercises.find((e) => e.exerciseName === exerciseName);
      if (!exerciseEntry) {
        exerciseEntry = {
          id: 'ex_' + Math.random().toString(36).substring(2, 9),
          exerciseId: 'ex_lib_' + exerciseName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
          exerciseName,
          category: guessMuscleCategory(exerciseName),
          notes: '',
          sets: [],
        };
        workout.exercises.push(exerciseEntry);
      }

      const setType = detectSetType(setOrderStr, setNotes);

      // Clean setNotes to extract user technical cues
      let cleanSetNote = setNotes;
      if (cleanSetNote) {
        cleanSetNote = cleanSetNote
          .replace(/^\[[WDF]\]\s*/i, '')
          .replace(/^(Warm up|Drop set|Failure)\s*$/i, '')
          .trim();
      }

      const newSet: WorkoutSet = {
        id: 'set_' + Math.random().toString(36).substring(2, 9),
        type: setType,
        weight: weightVal,
        reps: repsVal,
        distance: distanceVal,
        seconds: secondsVal,
        rpe: rpeVal && !isNaN(rpeVal) ? rpeVal : undefined,
        notes: cleanSetNote || undefined,
        completed: true,
      };

      exerciseEntry.sets.push(newSet);
      totalSetCount++;
    }

    const workouts = Array.from(workoutMap.values()).sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    );

    const startDate = workouts.length > 0 ? workouts[workouts.length - 1].startTime : undefined;
    const endDate = workouts.length > 0 ? workouts[0].startTime : undefined;

    return {
      success: true,
      workouts,
      stats: {
        workoutCount: workouts.length,
        exerciseCount: uniqueExercises.size,
        setCount: totalSetCount,
        startDate,
        endDate,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      workouts: [],
      error: err instanceof Error ? err.message : 'Unknown parsing error occurred',
      stats: { workoutCount: 0, exerciseCount: 0, setCount: 0 },
    };
  }
}

/**
 * Exports Workouts to exact Strong CSV format
 */
export function exportToStrongCSV(workouts: Workout[]): string {
  const headers = [
    'Date',
    'Workout Name',
    'Duration',
    'Exercise Name',
    'Set Order',
    'Weight',
    'Reps',
    'Distance',
    'Seconds',
    'Notes',
    'Workout Notes',
    'RPE',
  ];

  const lines: string[] = [headers.join(',')];

  const escapeCSV = (val: string | number | undefined | null) => {
    if (val === undefined || val === null) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const formatStrongDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    } catch {
      return isoStr;
    }
  };

  const formatStrongDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  for (const workout of workouts) {
    const dateFormatted = formatStrongDate(workout.startTime);
    const durationFormatted = formatStrongDuration(workout.durationSeconds);
    const workoutName = workout.name || 'Workout';
    const workoutNotes = workout.notes || '';

    for (const ex of workout.exercises) {
      let setOrderNum = 1;
      for (const set of ex.sets) {
        // Tag representation in notes or set order for lossless roundtrip
        let setOrderLabel = String(setOrderNum);
        let setNotes = set.notes || ex.notes || '';

        if (set.type === 'warmup') {
          setOrderLabel = 'W';
          setNotes = setNotes ? `[W] ${setNotes}` : '[W] Warm up';
        } else if (set.type === 'drop') {
          setOrderLabel = 'D';
          setNotes = setNotes ? `[D] ${setNotes}` : '[D] Drop set';
        } else if (set.type === 'failure') {
          setOrderLabel = 'F';
          setNotes = setNotes ? `[F] ${setNotes}` : '[F] Failure';
        }

        const row = [
          escapeCSV(dateFormatted),
          escapeCSV(workoutName),
          escapeCSV(durationFormatted),
          escapeCSV(ex.exerciseName),
          escapeCSV(setOrderLabel),
          escapeCSV(set.weight || 0),
          escapeCSV(set.reps || 0),
          escapeCSV(set.distance || 0),
          escapeCSV(set.seconds || 0),
          escapeCSV(setNotes),
          escapeCSV(workoutNotes),
          escapeCSV(set.rpe ?? ''),
        ];

        lines.push(row.join(','));
        setOrderNum++;
      }
    }
  }

  return lines.join('\n');
}
