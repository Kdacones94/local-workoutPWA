import React, { useState } from 'react';
import { Plus, Play, MoreVertical, Folder, Dumbbell, Trash2, Edit3, Copy, X } from 'lucide-react';
import { Exercise, Routine, RoutineExerciseTemplate, SetType, Workout } from '../types';
import { LocalStorageManager } from '../lib/storage';
import { AddExerciseModal } from './AddExerciseModal';

interface RoutinesViewProps {
  routines: Routine[];
  allExercises: Exercise[];
  unit: 'lbs' | 'kg';
  onStartWorkoutFromRoutine: (routine: Routine) => void;
  onStartEmptyWorkout: () => void;
  onRefreshRoutines: () => void;
}

export const RoutinesView: React.FC<RoutinesViewProps> = ({
  routines,
  allExercises,
  unit,
  onStartWorkoutFromRoutine,
  onStartEmptyWorkout,
  onRefreshRoutines,
}) => {
  const [activeMenuRoutineId, setActiveMenuRoutineId] = useState<string | null>(null);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [showAddModalForRoutine, setShowAddModalForRoutine] = useState<boolean>(false);

  // Group routines by folder
  const foldersMap = new Map<string, Routine[]>();
  routines.forEach((r) => {
    const f = r.folder || 'My Routines';
    if (!foldersMap.has(f)) foldersMap.set(f, []);
    foldersMap.get(f)!.push(r);
  });

  const handleDuplicateRoutine = async (routine: Routine) => {
    const copy: Routine = {
      ...routine,
      id: 'routine_' + Date.now(),
      name: `${routine.name} (Copy)`,
    };
    await LocalStorageManager.saveRoutine(copy);
    setActiveMenuRoutineId(null);
    onRefreshRoutines();
  };

  const handleDeleteRoutine = async (routineId: string) => {
    if (confirm('Delete this routine?')) {
      await LocalStorageManager.deleteRoutine(routineId);
      setActiveMenuRoutineId(null);
      onRefreshRoutines();
    }
  };

  const handleCreateNewRoutine = () => {
    const fresh: Routine = {
      id: 'routine_' + Date.now(),
      name: 'New Routine',
      folder: 'My Routines',
      exercises: [],
    };
    setEditingRoutine(fresh);
  };

  const handleSaveEditedRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoutine || !editingRoutine.name.trim()) return;
    await LocalStorageManager.saveRoutine(editingRoutine);
    setEditingRoutine(null);
    onRefreshRoutines();
  };

  const handleAddExercisesToEditingRoutine = (selected: Exercise[]) => {
    if (!editingRoutine) return;
    const newTemplates: RoutineExerciseTemplate[] = selected.map((ex) => ({
      exerciseId: ex.id,
      exerciseName: ex.name,
      category: ex.category,
      defaultSets: [
        { type: 'warmup', weight: 0, reps: 10 },
        { type: 'normal', weight: 0, reps: 8 },
        { type: 'normal', weight: 0, reps: 8 },
      ],
    }));

    setEditingRoutine({
      ...editingRoutine,
      exercises: [...editingRoutine.exercises, ...newTemplates],
    });
  };

  return (
    <div className="pb-32 max-w-4xl mx-auto px-4 pt-4">
      {/* Quick Start Hero CTA */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold text-white tracking-tight">Quick Start</h2>
          <span className="text-[11px] font-medium text-zinc-400">SQLite Ready · Offline</span>
        </div>
        <button
          onClick={onStartEmptyWorkout}
          className="w-full p-4 rounded-[26px] ios-btn-primary text-white font-bold flex items-center justify-between active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
              <Play className="w-5 h-5 fill-white text-white ml-0.5" />
            </div>
            <div className="text-left">
              <div className="text-base font-bold tracking-tight leading-tight">Start Empty Workout</div>
              <div className="text-xs text-white/80 font-normal mt-0.5">Log sets, RPE &amp; supersets on the fly</div>
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Routines Section Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Folder className="w-5 h-5 text-[#0A84FF]" />
          <h2 className="text-xl font-bold text-white tracking-tight">Templates &amp; Splits</h2>
        </div>
        <button
          onClick={handleCreateNewRoutine}
          className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full ios-btn-primary transition active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>New Template</span>
        </button>
      </div>

      {/* Routine Folders and Cards */}
      <div className="space-y-6">
        {routines.length === 0 ? (
          <div className="rounded-[28px] ios-glass p-8 text-center space-y-3">
            <Dumbbell className="w-9 h-9 text-[#0A84FF] mx-auto opacity-85" />
            <h3 className="text-base font-bold text-white">No Saved Routine Templates</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              Start an empty workout above or build reusable push/pull/legs templates with preconfigured sets and supersets.
            </p>
            <button
              type="button"
              onClick={handleCreateNewRoutine}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl ios-btn-primary text-xs font-bold active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Template</span>
            </button>
          </div>
        ) : (
          Array.from(foldersMap.entries()).map(([folderName, folderRoutines]) => (
          <div key={folderName} className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2 px-1">
              <span>{folderName}</span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-500 font-mono text-[11px]">{folderRoutines.length}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {folderRoutines.map((routine) => (
                <div
                  key={routine.id}
                  className="rounded-[26px] ios-glass p-5 flex flex-col justify-between hover:border-white/20 transition group relative"
                >
                  <div>
                    {/* Routine Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-base font-bold text-white group-hover:text-[#0A84FF] transition tracking-tight">
                          {routine.name}
                        </h3>
                        {routine.notes && (
                          <p className="text-xs text-zinc-400 mt-1 line-clamp-1">{routine.notes}</p>
                        )}
                      </div>

                      <div className="relative">
                        <button
                          onClick={() =>
                            setActiveMenuRoutineId(
                              activeMenuRoutineId === routine.id ? null : routine.id
                            )
                          }
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {/* Routine Actions Popup */}
                        {activeMenuRoutineId === routine.id && (
                          <div className="absolute right-0 top-8 z-20 w-36 rounded-2xl bg-zinc-950 border border-zinc-800 p-1.5 shadow-2xl animate-in zoom-in-95">
                            <button
                              onClick={() => {
                                setEditingRoutine(routine);
                                setActiveMenuRoutineId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-xl transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              onClick={() => handleDuplicateRoutine(routine)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-xl transition"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Duplicate
                            </button>
                            <button
                              onClick={() => handleDeleteRoutine(routine.id)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/40 rounded-xl transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Exercise List Pill Preview */}
                    <div className="mt-3 text-xs text-zinc-400 line-clamp-2">
                      {routine.exercises.length === 0 ? (
                        <span className="italic text-zinc-500">No exercises added yet</span>
                      ) : (
                        routine.exercises.map((e) => e.exerciseName).join(' · ')
                      )}
                    </div>
                  </div>

                  {/* Start Routine CTA */}
                  <div className="mt-5 pt-3 border-t border-white/[0.08] flex items-center justify-between">
                    <span className="text-xs text-zinc-400">
                      {routine.exercises.length} exercise{routine.exercises.length !== 1 ? 's' : ''}
                    </span>

                    <button
                      onClick={() => onStartWorkoutFromRoutine(routine)}
                      className="min-h-[40px] flex items-center gap-2 px-4 py-2 text-xs font-bold text-white ios-btn-primary rounded-full active:scale-95 transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Start Routine</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          ))
        )}
      </div>

      {/* Routine / Workout Template Editor / Creator Modal */}
      {editingRoutine && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-2 sm:p-4">
          <div className="w-full max-w-lg h-[88vh] max-h-[760px] flex flex-col rounded-[30px] ios-glass overflow-hidden animate-in zoom-in-95">
            <div className="pt-2.5 sm:hidden">
              <div className="ios-sheet-grabber" />
            </div>
            <div className="flex items-center justify-between p-4 px-5 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-white tracking-tight">
                {editingRoutine.id.startsWith('routine_') && !routines.some((r) => r.id === editingRoutine.id)
                  ? 'Create Workout Template'
                  : 'Edit Workout Template'}
              </h2>
              <button
                onClick={() => setEditingRoutine(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditedRoutine} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Template Name
                </label>
                <input
                  type="text"
                  value={editingRoutine.name}
                  onChange={(e) => setEditingRoutine({ ...editingRoutine, name: e.target.value })}
                  placeholder="e.g. Upper Body Strength, Leg Day 5x5"
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-sky-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Folder
                </label>
                <input
                  type="text"
                  value={editingRoutine.folder || ''}
                  onChange={(e) => setEditingRoutine({ ...editingRoutine, folder: e.target.value })}
                  placeholder="e.g. Push Pull Legs, 5-Day Split"
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={editingRoutine.notes || ''}
                  onChange={(e) => setEditingRoutine({ ...editingRoutine, notes: e.target.value })}
                  placeholder="Optional guidance or target rest intervals"
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-sky-500 resize-none"
                />
              </div>

              {/* Routine Exercises List */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Exercises ({editingRoutine.exercises.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddModalForRoutine(true)}
                    className="flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Exercise
                  </button>
                </div>

                <div className="space-y-3">
                  {editingRoutine.exercises.map((exTemplate, exIdx) => (
                    <div
                      key={exTemplate.exerciseId + '_' + exIdx}
                      className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-white text-sm">{exTemplate.exerciseName}</div>
                          <div className="text-[11px] text-zinc-400">
                            {exTemplate.category} · {exTemplate.defaultSets.length} planned sets
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...editingRoutine.exercises];
                            updated.splice(exIdx, 1);
                            setEditingRoutine({ ...editingRoutine, exercises: updated });
                          }}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-900 transition"
                          title="Remove exercise from template"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Sets list for this exercise template */}
                      <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                        <div className="grid grid-cols-[32px_1fr_68px_56px_28px] gap-1.5 text-[10px] font-bold text-zinc-500 uppercase tracking-wider text-center">
                          <span>Set</span>
                          <span className="text-left">Type</span>
                          <span>{unit.toUpperCase()}</span>
                          <span>Reps</span>
                          <span></span>
                        </div>

                        {exTemplate.defaultSets.map((ds, sIdx) => (
                          <div
                            key={sIdx}
                            className="grid grid-cols-[32px_1fr_68px_56px_28px] gap-1.5 items-center"
                          >
                            <span className="text-xs font-mono font-bold text-zinc-400 text-center">
                              {sIdx + 1}
                            </span>
                            <select
                              value={ds.type}
                              onChange={(e) => {
                                const updated = [...editingRoutine.exercises];
                                updated[exIdx].defaultSets[sIdx].type = e.target.value as SetType;
                                setEditingRoutine({ ...editingRoutine, exercises: updated });
                              }}
                              className="px-2 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
                            >
                              <option value="normal">Normal</option>
                              <option value="warmup">Warm-up</option>
                              <option value="drop">Drop</option>
                              <option value="failure">Failure</option>
                            </select>
                            <input
                              type="number"
                              placeholder="0"
                              value={ds.weight === 0 ? '' : ds.weight}
                              onChange={(e) => {
                                const updated = [...editingRoutine.exercises];
                                updated[exIdx].defaultSets[sIdx].weight = parseFloat(e.target.value) || 0;
                                setEditingRoutine({ ...editingRoutine, exercises: updated });
                              }}
                              className="text-center px-1.5 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono font-bold text-white focus:outline-none focus:border-sky-500"
                            />
                            <input
                              type="number"
                              placeholder="8"
                              value={ds.reps === 0 ? '' : ds.reps}
                              onChange={(e) => {
                                const updated = [...editingRoutine.exercises];
                                updated[exIdx].defaultSets[sIdx].reps = parseInt(e.target.value, 10) || 0;
                                setEditingRoutine({ ...editingRoutine, exercises: updated });
                              }}
                              className="text-center px-1.5 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono font-bold text-white focus:outline-none focus:border-sky-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...editingRoutine.exercises];
                                updated[exIdx].defaultSets.splice(sIdx, 1);
                                setEditingRoutine({ ...editingRoutine, exercises: updated });
                              }}
                              className="text-zinc-500 hover:text-rose-400 p-1 rounded"
                              title="Delete set"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...editingRoutine.exercises];
                            const last = updated[exIdx].defaultSets[updated[exIdx].defaultSets.length - 1];
                            updated[exIdx].defaultSets.push({
                              type: 'normal',
                              weight: last ? last.weight : 0,
                              reps: last ? last.reps : 8,
                            });
                            setEditingRoutine({ ...editingRoutine, exercises: updated });
                          }}
                          className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 flex items-center gap-1 pt-1 transition"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Planned Set</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingRoutine(null)}
                  className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-xl transition shadow-md shadow-sky-600/20 active:scale-95"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Exercise Modal for Routine Editor */}
      {showAddModalForRoutine && (
        <AddExerciseModal
          exercises={allExercises}
          onSelectExercises={handleAddExercisesToEditingRoutine}
          onClose={() => setShowAddModalForRoutine(false)}
        />
      )}
    </div>
  );
};
