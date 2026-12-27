import React, { useEffect, useState } from 'react';
import { Trophy, Clock, Dumbbell, CheckCircle2, Share2, Save, X, HardDrive } from 'lucide-react';
import { Workout } from '../types';
import { calculateWorkoutVolume, calculateTotalCompletedSets, formatDuration } from '../lib/calculations';
import { soundManager } from '../lib/sound';
import { LocalStorageManager } from '../lib/storage';
import { syncToLocalDirectory } from '../lib/pipelineExport';

interface WorkoutSummaryModalProps {
  workout: Workout;
  unit: 'lbs' | 'kg';
  onClose: () => void;
  onSaveAsRoutine?: (workout: Workout) => void;
}

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  workout,
  unit,
  onClose,
  onSaveAsRoutine,
}) => {
  const [pipelineSyncStatus, setPipelineSyncStatus] = useState<string | null>(null);

  useEffect(() => {
    soundManager.playPRFanfare();

    // Check if auto-export on workout completion is configured
    const checkAutoExport = async () => {
      const config = LocalStorageManager.getPipelineConfig();
      if (config.enabled && (config.schedule === 'EveryWorkout' || config.schedule === 'Daily')) {
        const handle = await LocalStorageManager.getDirectoryHandle();
        if (handle) {
          const allWorkouts = await LocalStorageManager.getWorkouts();
          const res = await syncToLocalDirectory(allWorkouts, handle);
          if (res.success) {
            setPipelineSyncStatus(`Pipeline auto-synced to folder "${handle.name}".`);
          }
        }
      }
    };
    checkAutoExport();
  }, []);

  const totalVolume = calculateWorkoutVolume(workout);
  const totalSets = calculateTotalCompletedSets(workout);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-2 sm:p-4 animate-in fade-in">
      <div className="w-full max-w-md rounded-[30px] ios-glass p-6 relative overflow-hidden animate-in zoom-in-95">
        <div className="ios-sheet-grabber sm:hidden" />
        {/* Glow backdrop */}
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-[#10b981]/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-[#34d399]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08] relative z-10">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#FF9F0A]" />
            <h3 className="text-lg font-bold tracking-tight text-white">Workout Complete</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workout Title & Date */}
        <div className="mt-4 text-center">
          <h2 className="text-xl font-bold text-white">{workout.name}</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {new Date(workout.startTime).toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-3 gap-2.5 my-6">
          <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800/80 text-center">
            <Clock className="w-4 h-4 text-teal-400 mx-auto mb-1" />
            <div className="text-xs text-zinc-400">Duration</div>
            <div className="text-sm font-bold font-mono text-white mt-0.5 tabular-nums">
              {formatDuration(workout.durationSeconds)}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800/80 text-center">
            <Dumbbell className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <div className="text-xs text-zinc-400">Volume</div>
            <div className="text-sm font-bold font-mono text-white mt-0.5 tabular-nums">
              {totalVolume.toLocaleString()} {unit}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800/80 text-center">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <div className="text-xs text-zinc-400">Sets</div>
            <div className="text-sm font-bold font-mono text-white mt-0.5 tabular-nums">
              {totalSets}
            </div>
          </div>
        </div>

        {/* Average RPE pill if logged */}
        {(() => {
          const rpeSets = workout.exercises.flatMap((e) =>
            e.sets.filter((s) => s.completed && s.rpe !== undefined && s.rpe > 0)
          );
          if (rpeSets.length === 0) return null;
          const avgRpe =
            Math.round((rpeSets.reduce((sum, s) => sum + (s.rpe || 0), 0) / rpeSets.length) * 10) / 10;
          return (
            <div className="mb-3 flex items-center justify-center">
              <span className="px-3 py-1 rounded-xl bg-purple-950/40 border border-purple-800/50 text-xs font-mono font-bold text-purple-300">
                Avg Session Intensity: @RPE {avgRpe} ({rpeSets.length} set{rpeSets.length > 1 ? 's' : ''})
              </span>
            </div>
          );
        })()}

        {/* Exercises Breakdown */}
        <div className="max-h-48 overflow-y-auto space-y-2 pr-1 my-3">
          {(() => {
            const ssGroups: string[] = [];
            return workout.exercises.map((ex) => {
              const completedSets = ex.sets.filter((s) => s.completed);
              const bestSet = completedSets.reduce(
                (best, curr) => (curr.weight > (best?.weight || 0) ? curr : best),
                completedSets[0]
              );
              let ssLabel = '';
              if (ex.supersetId) {
                let gIdx = ssGroups.indexOf(ex.supersetId);
                if (gIdx === -1) {
                  gIdx = ssGroups.length;
                  ssGroups.push(ex.supersetId);
                }
                ssLabel = `Superset ${String.fromCharCode(65 + (gIdx % 26))}`;
              }

              return (
                <div
                  key={ex.id}
                  className={`flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/60 border text-xs ${
                    ex.supersetId ? 'border-emerald-500/30' : 'border-zinc-800/60'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-zinc-200">
                      {ssLabel && (
                        <span className="text-emerald-400 font-mono mr-1.5">{ssLabel} ·</span>
                      )}
                      {ex.exerciseName}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {completedSets.length} set{completedSets.length > 1 ? 's' : ''} completed
                    </div>
                  </div>
                  {bestSet && (
                    <div className="text-right font-mono font-bold text-emerald-400">
                      {bestSet.weight} {unit} × {bestSet.reps}
                      {bestSet.rpe ? (
                        <span className="text-purple-400 ml-1">@{bestSet.rpe}</span>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>

        {/* Pipeline Sync Notification if triggered */}
        {pipelineSyncStatus && (
          <div className="my-3 flex items-center gap-2 p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-300">
            <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{pipelineSyncStatus}</span>
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 space-y-2">
          {onSaveAsRoutine && (
            <button
              onClick={() => onSaveAsRoutine(workout)}
              className="w-full py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded-xl transition"
            >
              <Save className="w-4 h-4 text-emerald-400" />
              Save as Routine Template
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full py-3 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-2xl shadow-lg shadow-emerald-600/20 active:scale-95 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
