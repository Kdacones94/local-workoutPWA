import React, { useState } from 'react';
import { Search, X, Plus, Check, Filter } from 'lucide-react';
import { EquipmentType, Exercise, MuscleGroup } from '../types';
import { LocalStorageManager } from '../lib/storage';

interface AddExerciseModalProps {
  exercises: Exercise[];
  onSelectExercises: (selected: Exercise[]) => void;
  onClose: () => void;
  onExerciseCreated?: (newExercise: Exercise) => void;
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

export const AddExerciseModal: React.FC<AddExerciseModalProps> = ({
  exercises,
  onSelectExercises,
  onClose,
  onExerciseCreated,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Custom exercise modal state
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<MuscleGroup>('Chest');
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>('Barbell');
  const [customInstructions, setCustomInstructions] = useState('');

  const filteredExercises = exercises.filter((ex) => {
    const matchesSearch =
      ex.name.toLowerCase().includes(search.toLowerCase()) ||
      ex.category.toLowerCase().includes(search.toLowerCase()) ||
      ex.equipment.toLowerCase().includes(search.toLowerCase());

    const matchesCategory = selectedCategory === 'All' || ex.category === selectedCategory;
    const matchesEquipment = selectedEquipment === 'All' || ex.equipment === selectedEquipment;

    return matchesSearch && matchesCategory && matchesEquipment;
  });

  const toggleSelect = (exercise: Exercise) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(exercise.id)) {
        next.delete(exercise.id);
      } else {
        next.add(exercise.id);
      }
      return next;
    });
  };

  const handleAddSelected = () => {
    const chosen = exercises.filter((ex) => selectedIds.has(ex.id));
    onSelectExercises(chosen);
    onClose();
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const newEx: Exercise = {
      id: 'custom_' + Date.now(),
      name: customName.trim(),
      category: customCategory,
      equipment: customEquipment,
      notes: customInstructions.trim() || undefined,
      isCustom: true,
      defaultRestSeconds: 90,
    };

    await LocalStorageManager.saveExercise(newEx);
    if (onExerciseCreated) onExerciseCreated(newEx);

    // Auto-select and close custom view
    setSelectedIds((prev) => new Set(prev).add(newEx.id));
    setIsCreatingCustom(false);
    setCustomName('');
    setCustomInstructions('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-lg h-[85vh] max-h-[720px] flex flex-col rounded-3xl ios-glass overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="pt-2.5"><div className="ios-sheet-grabber" /></div>
        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-4 border-b border-white/[0.08]">
          <h2 className="text-lg font-bold text-white">Add Exercises</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreatingCustom(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-400 border border-zinc-700 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Custom</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-4 pb-2">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search exercise, muscle, or equipment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition"
              autoFocus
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
        </div>

        {/* Category Filter Chips */}
        <div className="px-4 pb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition ${
              selectedCategory === 'All'
                ? 'bg-emerald-600 text-white'
                : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All Muscles
          </button>
          {MUSCLE_GROUPS.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Equipment Filter Chips */}
        <div className="px-4 pb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-zinc-800/80">
          <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1 mr-1 shrink-0">
            <Filter className="w-3 h-3" /> Equipment:
          </span>
          <button
            onClick={() => setSelectedEquipment('All')}
            className={`px-2.5 py-0.5 text-[11px] rounded transition ${
              selectedEquipment === 'All' ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All
          </button>
          {EQUIPMENT_TYPES.map((eq) => (
            <button
              key={eq}
              onClick={() => setSelectedEquipment(eq)}
              className={`px-2.5 py-0.5 text-[11px] rounded whitespace-nowrap transition ${
                selectedEquipment === eq ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {eq}
            </button>
          ))}
        </div>

        {/* Exercise List */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/60 p-2">
          {filteredExercises.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              <span className="text-sm text-zinc-400">No exercises found matching criteria</span>
              <button
                onClick={() => setIsCreatingCustom(true)}
                className="mt-3 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 transition"
              >
                Create Custom Exercise
              </button>
            </div>
          ) : (
            filteredExercises.map((ex) => {
              const isSelected = selectedIds.has(ex.id);
              return (
                <div
                  key={ex.id}
                  onClick={() => toggleSelect(ex)}
                  className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition select-none ${
                    isSelected ? 'bg-emerald-950/40 border border-emerald-800/50' : 'hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                        isSelected
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-zinc-700 bg-zinc-800 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{ex.name}</div>
                      <div className="text-xs text-zinc-400 flex items-center gap-1.5 mt-0.5">
                        <span>{ex.category}</span>
                        <span className="text-zinc-600">·</span>
                        <span>{ex.equipment}</span>
                        {ex.isCustom && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-emerald-400 text-[10px]">Custom</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer with Selected Count & CTA */}
        <div className="p-4 px-5 border-t border-zinc-800 bg-zinc-950 flex items-center justify-between">
          <div className="text-xs text-zinc-400">
            {selectedIds.size > 0 ? (
              <span>
                <strong className="text-emerald-400">{selectedIds.size}</strong> exercise
                {selectedIds.size > 1 ? 's' : ''} selected
              </span>
            ) : (
              <span>Select exercises to add</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              onClick={handleAddSelected}
              disabled={selectedIds.size === 0}
              className={`px-5 py-2 text-sm font-semibold rounded-xl text-white transition ${
                selectedIds.size > 0
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-600/20 active:scale-95'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              Add {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
            </button>
          </div>
        </div>

        {/* Custom Exercise Sub-Modal */}
        {isCreatingCustom && (
          <div className="absolute inset-0 z-10 bg-zinc-900 flex flex-col p-6 animate-in slide-in-from-right">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <h3 className="text-base font-bold text-white">Create Custom Exercise</h3>
              <button
                onClick={() => setIsCreatingCustom(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustom} className="mt-5 space-y-4 flex-1">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Exercise Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Belt Squat, Landmine Press"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Target Muscle Group
                </label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as MuscleGroup)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {MUSCLE_GROUPS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Equipment
                </label>
                <select
                  value={customEquipment}
                  onChange={(e) => setCustomEquipment(e.target.value as EquipmentType)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {EQUIPMENT_TYPES.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Description / Instructions (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Set pins to mid-shin, maintain neutral spine, drive through midfoot..."
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500 resize-none placeholder:text-zinc-600"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreatingCustom(false)}
                  className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={!customName.trim()}
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition disabled:opacity-50"
                >
                  Save & Select
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
