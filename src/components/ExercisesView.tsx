import React, { useState } from 'react';
import { Search, Plus, Dumbbell, Filter, Trophy, X, ChevronRight } from 'lucide-react';
import { EquipmentType, Exercise, MuscleGroup, Workout } from '../types';
import { calculateEstimated1RM, getExerciseSessionHistory } from '../lib/calculations';
import { LocalStorageManager } from '../lib/storage';
import { ExerciseSparkline } from './ExerciseSparkline';

interface ExercisesViewProps {
  exercises: Exercise[];
  workouts: Workout[];
  unit: 'lbs' | 'kg';
  onRefreshExercises: () => void;
}

const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Cardio',
  'Full Body',
  'Other',
];

const EQUIPMENT_TYPES: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'Smith Machine',
  'Kettlebell',
  'Bands',
  'Other',
];

export const ExercisesView: React.FC<ExercisesViewProps> = ({
  exercises,
  workouts,
  unit,
  onRefreshExercises,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('All');
  const [selectedDetailExercise, setSelectedDetailExercise] = useState<Exercise | null>(null);

  // Custom exercise modal
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<MuscleGroup>('Chest');
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>('Barbell');
  const [customNotes, setCustomNotes] = useState('');

  const filteredExercises = exercises.filter((ex) => {
    const matchesSearch =
      ex.name.toLowerCase().includes(search.toLowerCase()) ||
      ex.category.toLowerCase().includes(search.toLowerCase()) ||
      ex.equipment.toLowerCase().includes(search.toLowerCase());

    const matchesCategory = selectedCategory === 'All' || ex.category === selectedCategory;
    const matchesEquipment = selectedEquipment === 'All' || ex.equipment === selectedEquipment;

    return matchesSearch && matchesCategory && matchesEquipment;
  });

  const resetCustomForm = () => {
    setIsCreatingCustom(false);
    setEditingExercise(null);
    setCustomName('');
    setCustomNotes('');
    setCustomCategory('Chest');
    setCustomEquipment('Barbell');
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const nextExercise: Exercise = {
      id: editingExercise?.id || 'custom_' + Date.now(),
      name: customName.trim(),
      category: customCategory,
      equipment: customEquipment,
      notes: customNotes.trim() || undefined,
      isCustom: true,
      defaultRestSeconds: editingExercise?.defaultRestSeconds || 90,
    };

    await LocalStorageManager.saveExercise(nextExercise);
    resetCustomForm();
    setSelectedDetailExercise(null);
    onRefreshExercises();
  };

  const handleEditCustom = (exercise: Exercise) => {
    setEditingExercise(exercise);
    setCustomName(exercise.name);
    setCustomCategory(exercise.category);
    setCustomEquipment(exercise.equipment);
    setCustomNotes(exercise.notes || '');
    setIsCreatingCustom(true);
  };

  const handleDeleteCustom = async (exercise: Exercise) => {
    const confirmed = window.confirm(`Delete custom exercise "${exercise.name}"? Logged history keeps the old name.`);
    if (!confirmed) return;
    await LocalStorageManager.deleteExercise(exercise.id);
    setSelectedDetailExercise(null);
    onRefreshExercises();
  };

  // Find all logged sets for selected detail exercise
  const getExerciseLogs = (exercise: Exercise) => {
    const logs: { date: string; workoutName: string; weight: number; reps: number; e1rm: number }[] = [];
    workouts.forEach((w) => {
      const match = w.exercises.find((e) => e.exerciseId === exercise.id || e.exerciseName === exercise.name);
      if (match) {
        match.sets.forEach((s) => {
          if (s.completed && s.weight > 0) {
            logs.push({
              date: w.startTime.slice(0, 10),
              workoutName: w.name,
              weight: s.weight,
              reps: s.reps,
              e1rm: calculateEstimated1RM(s.weight, s.reps),
            });
          }
        });
      }
    });

    logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return logs;
  };

  return (
    <div className="pb-32 max-w-3xl mx-auto px-4 pt-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Exercise Directory</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {exercises.length} total exercises available offline
          </p>
        </div>
        <button
          onClick={() => setIsCreatingCustom(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-zinc-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span>New Exercise</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Search by name, muscle, or equipment..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-2.5 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Muscle Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={() => setSelectedCategory('All')}
          className={`px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition ${
            selectedCategory === 'All' ? 'bg-emerald-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
          }`}
        >
          All
        </button>
        {MUSCLE_GROUPS.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition ${
              selectedCategory === cat ? 'bg-emerald-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Equipment Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2">
        <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1 shrink-0 mr-1">
          <Filter className="w-3 h-3" /> Equipment:
        </span>
        <button
          onClick={() => setSelectedEquipment('All')}
          className={`px-2.5 py-0.5 text-[11px] rounded transition ${
            selectedEquipment === 'All' ? 'bg-zinc-800 text-white font-semibold' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          All
        </button>
        {EQUIPMENT_TYPES.map((eq) => (
          <button
            key={eq}
            onClick={() => setSelectedEquipment(eq)}
            className={`px-2.5 py-0.5 text-[11px] rounded whitespace-nowrap transition ${
              selectedEquipment === eq ? 'bg-zinc-800 text-white font-semibold' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {eq}
          </button>
        ))}
      </div>

      {/* Exercise Rows */}
      <div className="rounded-3xl ios-glass divide-y divide-white/[0.07] overflow-hidden">
        {filteredExercises.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No exercises found matching current filters.
          </div>
        ) : (
          filteredExercises.map((ex) => {
            const history = getExerciseSessionHistory(workouts, ex.id, ex.name, 5);
            return (
              <div
                key={ex.id}
                onClick={() => setSelectedDetailExercise(ex)}
                className="p-3.5 px-4 flex items-center justify-between gap-3 hover:bg-zinc-800/40 cursor-pointer transition select-none"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white truncate">{ex.name}</div>
                  <div className="text-xs text-zinc-400 flex items-center gap-1.5 mt-0.5">
                    <span>{ex.category}</span>
                    <span className="text-zinc-600">·</span>
                    <span>{ex.equipment}</span>
                    {ex.isCustom && (
                      <>
                        <span className="text-zinc-600">·</span>
                        <span className="text-emerald-400 text-[10px] font-medium">Custom</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <ExerciseSparkline history={history} unit={unit} />
                  <ChevronRight className="w-4 h-4 text-zinc-600" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Exercise Detail Modal */}
      {selectedDetailExercise && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="exercise-detail-title">
          <div className="w-full max-w-md max-h-[80vh] flex flex-col rounded-3xl ios-glass overflow-hidden animate-in zoom-in-95">
            <div className="pt-2.5"><div className="ios-sheet-grabber" /></div>
            <div className="flex items-center justify-between px-5 pb-4 border-b border-white/[0.08]">
              <div>
                <h3 id="exercise-detail-title" className="text-base font-bold text-white">{selectedDetailExercise.name}</h3>
                <div className="text-xs text-zinc-400">
                  {selectedDetailExercise.category} · {selectedDetailExercise.equipment}
                </div>
              </div>
              <button
                onClick={() => setSelectedDetailExercise(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Instructions / Form Cues if present */}
              {selectedDetailExercise.notes && (
                <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 leading-relaxed">
                  <div className="text-[10px] uppercase font-bold text-emerald-400 mb-1 tracking-wider">
                    Instructions & Form Cues
                  </div>
                  <p>{selectedDetailExercise.notes}</p>
                </div>
              )}

              {/* Exercise Log History */}
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Performance Log
              </div>

              {(() => {
                const logs = getExerciseLogs(selectedDetailExercise);
                if (logs.length === 0) {
                  return (
                    <div className="text-center py-8 text-xs text-zinc-500">
                      No sets logged yet for this exercise.
                    </div>
                  );
                }

                const bestSet = logs.reduce(
                  (best, curr) => (curr.weight > best.weight ? curr : best),
                  logs[0]
                );

                return (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-zinc-950 border border-emerald-500/30 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Trophy className="w-5 h-5 text-amber-400" />
                        <div>
                          <div className="text-[11px] text-zinc-400 font-medium">All-Time PR</div>
                          <div className="text-base font-extrabold text-white font-mono">
                            {bestSet.weight} {unit} × {bestSet.reps} reps
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-xs font-mono text-emerald-400">
                        Est 1RM: {bestSet.e1rm} {unit}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {logs.slice(0, 15).map((log, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/80 border border-zinc-800 text-xs font-mono"
                        >
                          <div className="text-zinc-400 font-sans">{log.date}</div>
                          <div className="font-bold text-white">
                            {log.weight} {unit} × {log.reps}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="p-4 px-5 border-t border-zinc-800 bg-zinc-950 flex justify-end gap-2">
              {selectedDetailExercise.isCustom && (
                <>
                  <button
                    onClick={() => handleEditCustom(selectedDetailExercise)}
                    className="px-4 py-2 text-xs font-bold text-emerald-300 bg-zinc-800 hover:bg-zinc-700 rounded-xl transition"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteCustom(selectedDetailExercise)}
                    className="px-4 py-2 text-xs font-bold text-rose-300 bg-zinc-800 hover:bg-zinc-700 rounded-xl transition"
                  >
                    Delete
                  </button>
                </>
              )}
              <button
                onClick={() => setSelectedDetailExercise(null)}
                className="px-5 py-2 text-xs font-bold text-white bg-zinc-800 hover:bg-zinc-700 rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Exercise Modal */}
      {isCreatingCustom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4" role="dialog" aria-modal="true" aria-labelledby="custom-exercise-title">
          <div className="w-full max-w-sm rounded-3xl ios-glass p-6 animate-in zoom-in-95">
            <div className="ios-sheet-grabber" />
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 id="custom-exercise-title" className="text-base font-bold text-white">
                {editingExercise ? 'Edit Custom Exercise' : 'Create Custom Exercise'}
              </h3>
              <button
                onClick={resetCustomForm}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
                aria-label="Close custom exercise form"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustom} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">
                  Exercise Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Belt Squat, Nordic Curl"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">
                  Muscle Group
                </label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as MuscleGroup)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {MUSCLE_GROUPS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">
                  Equipment
                </label>
                <select
                  value={customEquipment}
                  onChange={(e) => setCustomEquipment(e.target.value as EquipmentType)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {EQUIPMENT_TYPES.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">
                  Instructions / Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="e.g. Set bench to 30 degrees, pause 1s at stretch, explode upward..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500 resize-none placeholder:text-zinc-600"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={resetCustomForm}
                  className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!customName.trim()}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition disabled:opacity-50"
                >
                  Save Exercise
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
