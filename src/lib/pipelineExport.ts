import JSZip from 'jszip';
import { LocalStorageManager } from "../lib/storage";
import { Workout } from '../types';
import { calculateWorkoutVolume } from './calculations';
import { exportToStrongCSV } from './strongCsv';

export interface PipelineExportResult {
  success: boolean;
  message: string;
  filesWritten?: string[];
  zipBlob?: Blob;
  fileName?: string;
}

export function generateNormalizedJSONSchema(workouts: Workout[]): object {
  const normalizedWorkouts = workouts.map((w) => ({
    id: w.id,
    name: w.name,
    start_time: w.startTime,
    end_time: w.endTime || null,
    duration_seconds: w.durationSeconds,
    duration_minutes: Math.round((w.durationSeconds / 60) * 10) / 10,
    total_volume: calculateWorkoutVolume(w),
    notes: w.notes || null,
    routine_id: w.routineId || null,
  }));

  const flatSets: object[] = [];
  workouts.forEach((w) => {
    w.exercises.forEach((ex, exIndex) => {
      ex.sets.forEach((s, sIndex) => {
        flatSets.push({
          workout_id: w.id,
          workout_date: w.startTime,
          workout_name: w.name,
          exercise_id: ex.exerciseId,
          exercise_name: ex.exerciseName,
          category: ex.category,
          exercise_order: exIndex + 1,
          set_order: sIndex + 1,
          set_type: s.type,
          weight: s.weight,
          reps: s.reps,
          volume: s.completed ? s.weight * s.reps : 0,
          rpe: s.rpe ?? null,
          distance_meters: s.distance ?? 0,
          duration_seconds: s.seconds ?? 0,
          completed: s.completed,
          notes: ex.notes || null,
        });
      });
    });
  });

  return {
    schema_version: '2.0.0',
    generated_at: new Date().toISOString(),
    generator: 'IronGrindr Local-First & Open Source Data Pipeline Exporter',
    tables: {
      workouts: normalizedWorkouts,
      sets: flatSets,
    },
    metadata: {
      total_workouts: workouts.length,
      total_sets: flatSets.length,
      columns_dictionary: {
        workouts: ['id', 'name', 'start_time', 'end_time', 'duration_seconds', 'total_volume', 'notes'],
        sets: ['workout_id', 'workout_date', 'exercise_name', 'category', 'set_order', 'set_type', 'weight', 'reps', 'volume', 'rpe'],
      },
    },
  };
}

export function generateMetricsSummary(workouts: Workout[]): object {
  const volumeByCategory: Record<string, number> = {};
  const setsByCategory: Record<string, number> = {};
  let totalVolumeAllTime = 0;
  let totalCompletedSets = 0;
  let totalDurationSeconds = 0;

  workouts.forEach((w) => {
    totalDurationSeconds += w.durationSeconds || 0;
    w.exercises.forEach((ex) => {
      const cat = ex.category || 'Other';
      ex.sets.forEach((s) => {
        if (s.completed) {
          totalCompletedSets++;
          const vol = s.weight * s.reps;
          totalVolumeAllTime += vol;
          volumeByCategory[cat] = (volumeByCategory[cat] || 0) + vol;
          setsByCategory[cat] = (setsByCategory[cat] || 0) + 1;
        }
      });
    });
  });

  return {
    export_timestamp: new Date().toISOString(),
    total_workouts_logged: workouts.length,
    total_volume_lifted: totalVolumeAllTime,
    total_sets_completed: totalCompletedSets,
    total_training_hours: Math.round((totalDurationSeconds / 3600) * 10) / 10,
    volume_by_muscle_group: volumeByCategory,
    sets_by_muscle_group: setsByCategory,
  };
}

/**
 * Creates the complete weekly export package (CSV + JSON Schema + Metrics Summary)
 */
export async function createWeeklyPipelineArchive(workouts: Workout[]): Promise<{
  zipBlob: Blob;
  fileName: string;
  csvContent: string;
  jsonContent: string;
  summaryContent: string;
}> {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const weekNum = getWeekNumber(now);
  const baseName = `IronGrindr_Pipeline_${dateStr}_W${weekNum}`;

  const csvContent = exportToStrongCSV(workouts);
  const jsonSchema = generateNormalizedJSONSchema(workouts);
  const jsonContent = JSON.stringify(jsonSchema, null, 2);
  const summaryObj = generateMetricsSummary(workouts);
  const summaryContent = JSON.stringify(summaryObj, null, 2);

  const zip = new JSZip();
  zip.file(`${baseName}_Workouts.csv`, csvContent);
  zip.file(`${baseName}_Schema.json`, jsonContent);
  zip.file(`${baseName}_Summary.json`, summaryContent);

  // Add a handy README for automated pipeline scripts (Python, R, Pandas)
  const readmeContent = `# IronGrindr Automated Data Pipeline Archive (Local-First & Open Source)
Generated on: ${now.toISOString()}

This archive contains:
1. \`${baseName}_Workouts.csv\`: Exact 100% Strong app compatible CSV file.
2. \`${baseName}_Schema.json\`: Relational JSON schema with normalized workouts and set data for direct Pandas or SQL ingestion.
3. \`${baseName}_Summary.json\`: High-level aggregated volume and muscle group distribution.

### Python / Pandas Quick Load Example:
\`\`\`python
import pandas as pd
import json

# 1. Load Strong CSV:
df_csv = pd.read_csv("${baseName}_Workouts.csv")

# 2. Or load relational JSON tables:
with open("${baseName}_Schema.json") as f:
    schema = json.load(f)

df_workouts = pd.DataFrame(schema["tables"]["workouts"])
df_sets = pd.DataFrame(schema["tables"]["sets"])

print("Total Tonnage:", df_sets["volume"].sum())
\`\`\`
`;
  zip.file('PIPELINE_README.md', readmeContent);

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const fileName = `${baseName}.zip`;

  return {
    zipBlob,
    fileName,
    csvContent,
    jsonContent,
    summaryContent,
  };
}

/**
 * Writes the weekly files directly to the local directory handle if configured
 */
export async function syncToLocalDirectory(
  workouts: Workout[],
  directoryHandle?: FileSystemDirectoryHandle | null
): Promise<PipelineExportResult> {
  try {
    const handle = directoryHandle || (await LocalStorageManager.getDirectoryHandle());

    if (!handle) {
      return {
        success: false,
        message: 'No local directory connected. Please connect a directory in Settings.',
      };
    }

    // Check permission
    const permOpts = { mode: 'readwrite' as const };
    const queryResult = await (handle as any).queryPermission(permOpts);
    if (queryResult !== 'granted') {
      const requestResult = await (handle as any).requestPermission(permOpts);
      if (requestResult !== 'granted') {
        return {
          success: false,
          message: 'Permission to write to the chosen directory was denied.',
        };
      }
    }

    const { csvContent, jsonContent, summaryContent } = await createWeeklyPipelineArchive(workouts);
    const dateStr = new Date().toISOString().slice(0, 10);

    const filesWritten: string[] = [];

    // Write CSV
    const csvFileName = `IronGrindr_Workouts_${dateStr}.csv`;
    const csvFileHandle = await handle.getFileHandle(csvFileName, { create: true });
    const csvWritable = await (csvFileHandle as any).createWritable();
    await csvWritable.write(csvContent);
    await csvWritable.close();
    filesWritten.push(csvFileName);

    // Write JSON Schema
    const jsonFileName = `IronGrindr_Schema_${dateStr}.json`;
    const jsonFileHandle = await handle.getFileHandle(jsonFileName, { create: true });
    const jsonWritable = await (jsonFileHandle as any).createWritable();
    await jsonWritable.write(jsonContent);
    await jsonWritable.close();
    filesWritten.push(jsonFileName);

    // Write Summary
    const summaryFileName = `IronGrindr_Summary_${dateStr}.json`;
    const summaryFileHandle = await handle.getFileHandle(summaryFileName, { create: true });
    const summaryWritable = await (summaryFileHandle as any).createWritable();
    await summaryWritable.write(summaryContent);
    await summaryWritable.close();
    filesWritten.push(summaryFileName);

    // Update last export timestamp
    LocalStorageManager.savePipelineConfig({ lastExportDate: new Date().toISOString() });

    return {
      success: true,
      message: `Successfully wrote ${filesWritten.length} pipeline files to folder "${handle.name}".`,
      filesWritten,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Failed to write to local directory.',
    };
  }
}

/**
 * Triggers direct browser download of the pipeline zip bundle
 */
export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getWeekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return weekNo;
}
