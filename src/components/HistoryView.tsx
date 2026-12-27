import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Dumbbell,
  MoreVertical,
  Trash2,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  X,
  Search,
  Filter,
  Sparkles,
  Flame,
  CheckCircle2,
  Pencil,
  Plus,
  Minus,
  Save,
  Check,
  AlertCircle,
} from 'lucide-react';
import { localDateStamp } from '../lib/localDate';
import { Workout, WorkoutSet, SetType } from '../types';
import {
  calculateWorkoutVolume,
  calculateTotalCompletedSets,
  formatDuration,
} from '../lib/calculations';
import { LocalStorageManager } from '../lib/storage';

interface HistoryViewProps {
  workouts: Workout[];
  unit: 'lbs' | 'kg';
  onPerformAgain: (workout: Workout) => void;
  onRefreshWorkouts: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  workouts,
  unit,
  onPerformAgain,
  onRefreshWorkouts,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWorkoutDetail, setSelectedWorkoutDetail] = useState<Workout | null>(null);
  const [activeMenuWorkoutId, setActiveMenuWorkoutId] = useState<string | null>(null);

  // Quick Edit State
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [quickEditError, setQuickEditError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  // Calendar State
  const [viewMonth, setViewMonth] = useState<Date>(() => new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [isCalendarExpanded, setIsCalendarExpanded] = useState<boolean>(true);

  // Map workouts by day string: 'YYYY-MM-DD'
  const workoutDayMap = useMemo(() => {
    const map: Record<string, Workout[]> = {};
    workouts.forEach((w) => {
      const dayStr = w.startTime.slice(0, 10);
      if (!map[dayStr]) map[dayStr] = [];
      map[dayStr].push(w);
    });
    return map;
  }, [workouts]);

  // Calendar navigation
  const handlePrevMonth = () => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleGoToday = () => {
    const today = new Date();
    setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    const todayStr = localDateStamp(today);
    setSelectedCalendarDate(todayStr);
  };

  // Calendar Grid Cells Computation
  const calendarGrid = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();

    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: {
      dayNumber: number;
      dateString: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      workouts: Workout[];
    }[] = [];

    const todayStr = localDateStamp();

    // Previous month filler days
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(year, month - 1, d);
      const dateStr = `${prevDate.getFullYear()}-${(prevDate.getMonth() + 1)
        .toString()
        .padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      cells.push({
        dayNumber: d,
        dateString: dateStr,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        workouts: workoutDayMap[dateStr] || [],
      });
    }

    // Current month days
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const padD = d.toString().padStart(2, '0');
      const padM = (month + 1).toString().padStart(2, '0');
      const dateStr = `${year}-${padM}-${padD}`;
      cells.push({
        dayNumber: d,
        dateString: dateStr,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        workouts: workoutDayMap[dateStr] || [],
      });
    }

    // Next month filler days to complete 7-day grid row
    const remainder = cells.length % 7;
    if (remainder > 0) {
      const needed = 7 - remainder;
      for (let d = 1; d <= needed; d++) {
        const nextDate = new Date(year, month + 1, d);
        const dateStr = `${nextDate.getFullYear()}-${(nextDate.getMonth() + 1)
          .toString()
          .padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
        cells.push({
          dayNumber: d,
          dateString: dateStr,
          isCurrentMonth: false,
          isToday: dateStr === todayStr,
          workouts: workoutDayMap[dateStr] || [],
        });
      }
    }

    return cells;
  }, [viewMonth, workoutDayMap]);

  // Monthly Summary Stats
  const monthStats = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const prefix = `${year}-${(month + 1).toString().padStart(2, '0')}`;
    const monthWorkouts = workouts.filter((w) => w.startTime.startsWith(prefix));
    const activeDays = new Set(monthWorkouts.map((w) => w.startTime.slice(0, 10))).size;

    let totalVol = 0;
    monthWorkouts.forEach((w) => {
      totalVol += calculateWorkoutVolume(w);
    });

    return {
      count: monthWorkouts.length,
      activeDays,
      volume: totalVol,
    };
  }, [workouts, viewMonth]);

  // Filtered workouts based on search term AND calendar date selection
  const filteredWorkouts = useMemo(() => {
    return workouts.filter((w) => {
      // If a specific calendar date is selected, filter strictly to that day
      if (selectedCalendarDate && !w.startTime.startsWith(selectedCalendarDate)) {
        return false;
      }

      if (!searchTerm.trim()) return true;

      const term = searchTerm.toLowerCase();
      const matchesName = w.name.toLowerCase().includes(term);
      const matchesExercise = w.exercises.some((e) =>
        e.exerciseName.toLowerCase().includes(term)
      );
      return matchesName || matchesExercise;
    });
  }, [workouts, selectedCalendarDate, searchTerm]);

  const handleDeleteWorkout = async (workoutId: string) => {
    if (confirm('Delete this workout from history?')) {
      await LocalStorageManager.deleteWorkout(workoutId);
      setActiveMenuWorkoutId(null);
      if (selectedWorkoutDetail?.id === workoutId) {
        setSelectedWorkoutDetail(null);
      }
      if (editingWorkout?.id === workoutId) {
        setEditingWorkout(null);
      }
      onRefreshWorkouts();
    }
  };

  // --- QUICK EDIT HANDLERS ---
  const handleStartQuickEdit = (workout: Workout) => {
    const clone: Workout = JSON.parse(JSON.stringify(workout));
    setQuickEditError(null);
    setEditingWorkout(clone);
    setActiveMenuWorkoutId(null);
  };

  const handleUpdateSet = (exerciseIndex: number, setIndex: number, fields: Partial<WorkoutSet>) => {
    if (!editingWorkout) return;
    const updatedExercises = [...editingWorkout.exercises];
    const targetExercise = { ...updatedExercises[exerciseIndex] };
    const updatedSets = [...targetExercise.sets];
    updatedSets[setIndex] = { ...updatedSets[setIndex], ...fields };
    targetExercise.sets = updatedSets;
    updatedExercises[exerciseIndex] = targetExercise;

    setEditingWorkout({
      ...editingWorkout,
      exercises: updatedExercises,
    });
  };

  const handleStepWeight = (exerciseIndex: number, setIndex: number, delta: number) => {
    if (!editingWorkout) return;
    const current = editingWorkout.exercises[exerciseIndex].sets[setIndex].weight || 0;
    const step = unit === 'lbs' ? delta * 5 : delta * 2.5;
    const updated = Math.max(0, parseFloat((current + step).toFixed(1)));
    handleUpdateSet(exerciseIndex, setIndex, { weight: updated });
  };

  const handleStepReps = (exerciseIndex: number, setIndex: number, delta: number) => {
    if (!editingWorkout) return;
    const current = editingWorkout.exercises[exerciseIndex].sets[setIndex].reps || 0;
    const updated = Math.max(0, current + delta);
    handleUpdateSet(exerciseIndex, setIndex, { reps: updated });
  };

  const handleAddSetToExercise = (exerciseIndex: number) => {
    if (!editingWorkout) return;
    const targetExercise = editingWorkout.exercises[exerciseIndex];
    const lastSet = targetExercise.sets[targetExercise.sets.length - 1];
    const newSet: WorkoutSet = {
      id: 'set_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      type: lastSet ? lastSet.type : 'normal',
      weight: lastSet ? lastSet.weight : (unit === 'lbs' ? 135 : 60),
      reps: lastSet ? lastSet.reps : 8,
      completed: true,
    };
    const updatedExercises = [...editingWorkout.exercises];
    updatedExercises[exerciseIndex] = {
      ...targetExercise,
      sets: [...targetExercise.sets, newSet],
    };
    setEditingWorkout({
      ...editingWorkout,
      exercises: updatedExercises,
    });
  };

  const handleDeleteSetFromExercise = (exerciseIndex: number, setIndex: number) => {
    if (!editingWorkout) return;
    const targetExercise = editingWorkout.exercises[exerciseIndex];
    if (targetExercise.sets.length <= 1) {
      setQuickEditError('An exercise must contain at least one set in your log.');
      return;
    }
    setQuickEditError(null);
    const updatedSets = targetExercise.sets.filter((_, idx) => idx !== setIndex);
    const updatedExercises = [...editingWorkout.exercises];
    updatedExercises[exerciseIndex] = {
      ...targetExercise,
      sets: updatedSets,
    };
    setEditingWorkout({
      ...editingWorkout,
      exercises: updatedExercises,
    });
  };

  const handleSaveQuickEdit = async () => {
    if (!editingWorkout) return;
    await LocalStorageManager.saveWorkout(editingWorkout);
    if (selectedWorkoutDetail?.id === editingWorkout.id) {
      setSelectedWorkoutDetail(editingWorkout);
    }
    setSaveSuccessMessage(`Successfully updated "${editingWorkout.name}"!`);
    setEditingWorkout(null);
    onRefreshWorkouts();
    setTimeout(() => setSaveSuccessMessage(null), 3000);
  };

  // Format month and year label
  const monthYearLabel = viewMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  // Calculate live volume and sets for the currently edited workout
  const liveEditVolume = editingWorkout ? calculateWorkoutVolume(editingWorkout) : 0;
  const liveEditSets = editingWorkout ? calculateTotalCompletedSets(editingWorkout) : 0;

  return (
    <div className="pb-32 max-w-3xl mx-auto px-4 pt-4 space-y-5">
      {/* HEADER SECTION */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            Workout History
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
              {workouts.length} total
            </span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Interactive training calendar, quick edits & session breakdown
          </p>
        </div>

        {/* Quick Today Jump */}
        <button
          type="button"
          onClick={handleGoToday}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        >
          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
          <span>Today</span>
        </button>
      </div>

      {/* SUCCESS TOAST BANNER */}
      {saveSuccessMessage && (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{saveSuccessMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMessage(null)}
            className="text-emerald-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* CALENDAR VISUALIZATION CARD */}
      <div className="rounded-3xl ios-glass p-4 shadow-lg space-y-3.5">
        {/* Month Navigation & Toggle Bar */}
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-white">{monthYearLabel}</h3>
            {monthStats.count > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {monthStats.count} workout{monthStats.count !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {/* Prev Month */}
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Next Month */}
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Expand / Collapse */}
            <button
              type="button"
              onClick={() => setIsCalendarExpanded(!isCalendarExpanded)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition ml-1"
              title={isCalendarExpanded ? 'Collapse Calendar' : 'Expand Calendar'}
            >
              {isCalendarExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Monthly Summary Badges */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="p-2 rounded-xl bg-zinc-950 border border-zinc-850">
            <div className="text-[10px] text-zinc-500">Workouts</div>
            <div className="text-sm font-bold font-mono text-emerald-400 mt-0.5">
              {monthStats.count}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-zinc-950 border border-zinc-850">
            <div className="text-[10px] text-zinc-500">Active Days</div>
            <div className="text-sm font-bold font-mono text-emerald-400 mt-0.5">
              {monthStats.activeDays}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-zinc-950 border border-zinc-850">
            <div className="text-[10px] text-zinc-500">Month Volume</div>
            <div className="text-sm font-bold font-mono text-amber-400 mt-0.5">
              {monthStats.volume >= 1000
                ? `${(monthStats.volume / 1000).toFixed(1)}k`
                : monthStats.volume}{' '}
              <span className="text-[10px] font-normal">{unit}</span>
            </div>
          </div>
        </div>

        {/* Collapsible Calendar Grid */}
        {isCalendarExpanded && (
          <div className="space-y-1.5 pt-1">
            {/* Weekday Labels */}
            <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              <div>Sun</div>
              <div>Mon</div>
              <div>Tue</div>
              <div>Wed</div>
              <div>Thu</div>
              <div>Fri</div>
              <div>Sat</div>
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarGrid.map((cell) => {
                const hasWorkouts = cell.workouts.length > 0;
                const isSelected = selectedCalendarDate === cell.dateString;

                return (
                  <button
                    key={cell.dateString}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setSelectedCalendarDate(null);
                      } else {
                        setSelectedCalendarDate(cell.dateString);
                      }
                    }}
                    title={
                      hasWorkouts
                        ? `${cell.dateString}: ${cell.workouts.map((w) => w.name).join(', ')}`
                        : cell.dateString
                    }
                    className={`relative aspect-square flex flex-col items-center justify-center rounded-xl p-1 text-xs font-semibold transition group ${
                      !cell.isCurrentMonth
                        ? 'text-zinc-600 opacity-40 hover:opacity-80'
                        : isSelected
                        ? 'bg-emerald-600 text-white shadow-lg ring-2 ring-emerald-400 scale-[1.03] z-10'
                        : hasWorkouts
                        ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/40 hover:bg-emerald-500/25 hover:border-emerald-400'
                        : cell.isToday
                        ? 'bg-zinc-800 text-white border border-zinc-600'
                        : 'text-zinc-400 hover:bg-zinc-800/80 hover:text-white'
                    }`}
                  >
                    <span className="leading-none">{cell.dayNumber}</span>

                    {/* Workout Indicator Dots */}
                    {hasWorkouts && (
                      <div className="flex items-center gap-0.5 mt-1">
                        {cell.workouts.slice(0, 3).map((_, idx) => (
                          <span
                            key={idx}
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected
                                ? 'bg-white'
                                : 'bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Calendar Legend */}
            <div className="flex items-center justify-between pt-2 px-1 text-[11px] text-zinc-500">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)] inline-block" />
                  <span>Workout day</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full border border-zinc-600 inline-block" />
                  <span>Today</span>
                </div>
              </div>
              <span className="text-zinc-600 italic">Tap any date to filter</span>
            </div>
          </div>
        )}
      </div>

      {/* ACTIVE DATE FILTER CALLOUT BANNER */}
      {selectedCalendarDate && (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400" />
            <div>
              <span className="text-zinc-400">Filtering date: </span>
              <strong className="text-white font-mono">
                {new Date(selectedCalendarDate + 'T12:00:00').toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </strong>
              <span className="text-emerald-400 ml-2 font-semibold">
                ({filteredWorkouts.length} session{filteredWorkouts.length !== 1 ? 's' : ''} found)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedCalendarDate(null)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-white transition"
          >
            <X className="w-3.5 h-3.5" />
            <span>Show All</span>
          </button>
        </div>
      )}

      {/* SEARCH INPUT */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
        <input
          type="text"
          placeholder="Search past workouts, exercises, or form cues..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute right-3 top-2.5 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* WORKOUTS LIST */}
      <div className="space-y-3.5">
        {filteredWorkouts.length === 0 ? (
          <div className="text-center py-14 px-4 ios-glass rounded-[28px] space-y-2.5">
            <Calendar className="w-10 h-10 text-[#10b981] mx-auto opacity-80" />
            <h3 className="text-base font-bold text-white">No workouts recorded</h3>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto">
              {selectedCalendarDate
                ? `No training sessions were logged on ${selectedCalendarDate}. Tap "Show All" or select another highlighted date.`
                : searchTerm
                ? 'Try searching with a different exercise or workout name.'
                : 'Start your first real session on the Workout tab, import a Strong.csv / .sqlite file in Database, or load optional demo sessions.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              {selectedCalendarDate && (
                <button
                  type="button"
                  onClick={() => setSelectedCalendarDate(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full ios-btn-primary text-xs font-bold transition"
                >
                  <span>View All History</span>
                </button>
              )}
              {!selectedCalendarDate && !searchTerm && workouts.length === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const confirmed = window.confirm(
                      'Load sample workouts? This adds demo history on top of anything already logged.'
                    );
                    if (!confirmed) return;
                    await LocalStorageManager.loadDemoData();
                    onRefreshWorkouts();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full ios-glass-subtle hover:bg-white/10 text-xs font-semibold text-[#10b981] transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Sample Workouts</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          filteredWorkouts.map((workout) => {
            const totalVol = calculateWorkoutVolume(workout);
            const totalSets = calculateTotalCompletedSets(workout);
            const dateObj = new Date(workout.startTime);

            return (
              <div
                key={workout.id}
                className="rounded-[26px] ios-glass p-4 hover:border-white/20 transition"
              >
                {/* Workout Card Top */}
                <div className="flex items-start justify-between pb-2.5 border-b border-zinc-800/80">
                  <div>
                    <h3 className="text-base font-bold text-white">{workout.name}</h3>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {dateObj.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </div>
                  </div>

                  <div className="relative flex items-center gap-1">
                    <button
                      onClick={() =>
                        setActiveMenuWorkoutId(
                          activeMenuWorkoutId === workout.id ? null : workout.id
                        )
                      }
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {activeMenuWorkoutId === workout.id && (
                      <div className="absolute right-0 top-8 z-20 w-44 rounded-2xl bg-zinc-950 border border-zinc-800 p-1.5 shadow-2xl animate-in zoom-in-95">
                        <button
                          onClick={() => {
                            handleStartQuickEdit(workout);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-950/30 rounded-xl transition text-left"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Quick Edit Session
                        </button>
                        <button
                          onClick={() => {
                            onPerformAgain(workout);
                            setActiveMenuWorkoutId(null);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 rounded-xl transition text-left"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                          Perform Again
                        </button>
                        <button
                          onClick={() => handleDeleteWorkout(workout.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/40 rounded-xl transition text-left"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Workout
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Key Metrics Strip */}
                <div className="flex items-center gap-4 py-2.5 text-xs text-zinc-400 font-mono">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{formatDuration(workout.durationSeconds)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {totalVol.toLocaleString()} {unit}
                    </span>
                  </div>
                  <div>
                    <span>{totalSets} sets</span>
                  </div>
                </div>

                {/* Exercises preview */}
                <div className="space-y-1 pt-1">
                  {(() => {
                    const ssOrder: string[] = [];
                    return workout.exercises.map((ex) => {
                      const completed = ex.sets.filter((s) => s.completed);
                      const best = completed.reduce(
                        (max, s) => (s.weight > (max?.weight || 0) ? s : max),
                        completed[0]
                      );
                      let ssTag = '';
                      if (ex.supersetId) {
                        let gIdx = ssOrder.indexOf(ex.supersetId);
                        if (gIdx === -1) {
                          gIdx = ssOrder.length;
                          ssOrder.push(ex.supersetId);
                        }
                        ssTag = `SS ${String.fromCharCode(65 + (gIdx % 26))}`;
                      }

                      return (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between text-xs py-0.5"
                        >
                          <span className="text-zinc-300 font-medium truncate pr-2">
                            {ssTag && (
                              <span className="text-emerald-400 font-mono font-bold mr-1.5">
                                [{ssTag}]
                              </span>
                            )}
                            {completed.length}× {ex.exerciseName}
                          </span>
                          {best && (
                            <span className="text-zinc-400 font-mono shrink-0">
                              {best.weight} {unit} × {best.reps}
                            </span>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* View Details, Quick Edit & Repeat Buttons */}
                <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onPerformAgain(workout)}
                    className="flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Repeat</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {/* Direct Quick Edit Trigger */}
                    <button
                      onClick={() => handleStartQuickEdit(workout)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-amber-400 hover:text-amber-300 transition active:scale-95"
                      title="Adjust weights or reps for this workout"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Quick Edit</span>
                    </button>

                    <button
                      onClick={() => setSelectedWorkoutDetail(workout)}
                      className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition px-2 py-1.5"
                    >
                      <span>View Sets</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* WORKOUT DETAIL MODAL */}
      {selectedWorkoutDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
          <div className="w-full max-w-lg h-[80vh] flex flex-col rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between p-4 px-5 border-b border-zinc-800">
              <div>
                <h3 className="text-base font-bold text-white">
                  {selectedWorkoutDetail.name}
                </h3>
                <div className="text-xs text-zinc-400">
                  {new Date(selectedWorkoutDetail.startTime).toLocaleString()}
                </div>
              </div>
              <button
                onClick={() => setSelectedWorkoutDetail(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {selectedWorkoutDetail.notes && (
                <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300">
                  <div className="font-semibold text-zinc-400 mb-0.5">Workout Notes:</div>
                  {selectedWorkoutDetail.notes}
                </div>
              )}

              {(() => {
                const ssGroups: string[] = [];
                return selectedWorkoutDetail.exercises.map((ex) => {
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
                      className={`rounded-2xl bg-zinc-950 border p-3.5 ${
                        ex.supersetId ? 'border-emerald-500/30' : 'border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="font-bold text-white text-sm">{ex.exerciseName}</div>
                        {ssLabel && (
                          <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                            {ssLabel}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {ex.sets.map((set, sIdx) => (
                          <div key={set.id} className="space-y-0.5">
                            <div
                              className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-zinc-900/60 font-mono"
                            >
                              <span className="text-zinc-400">
                                Set {sIdx + 1} {set.type !== 'normal' && `(${set.type})`}
                              </span>
                              <span className="font-bold text-emerald-400">
                                {set.weight} {unit} × {set.reps} reps
                                {set.rpe && <span className="text-zinc-500 ml-1.5">@RPE {set.rpe}</span>}
                              </span>
                            </div>
                            {set.notes && (
                              <div className="text-[10px] text-amber-400/90 italic px-2 pb-0.5">
                                ↳ "{set.notes}"
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="p-4 px-5 border-t border-zinc-800 bg-zinc-950 flex items-center justify-between gap-3">
              {/* Quick Edit button directly from Detail Modal */}
              <button
                onClick={() => {
                  const toEdit = selectedWorkoutDetail;
                  setSelectedWorkoutDetail(null);
                  handleStartQuickEdit(toEdit);
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-400 bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 rounded-xl transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Quick Edit</span>
              </button>

              <button
                onClick={() => {
                  onPerformAgain(selectedWorkoutDetail);
                  setSelectedWorkoutDetail(null);
                }}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition"
              >
                Perform Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK EDIT MODAL */}
      {editingWorkout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
          <div className="w-full max-w-xl h-[88vh] flex flex-col rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-4 px-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Quick Edit Session
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                      Live
                    </span>
                  </h3>
                  <div className="text-xs text-zinc-400 font-mono mt-0.5">
                    {new Date(editingWorkout.startTime).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    ·{' '}
                    <span className="text-emerald-400 font-bold">
                      {liveEditVolume.toLocaleString()} {unit}
                    </span>{' '}
                    · {liveEditSets} sets
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingWorkout(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {quickEditError && (
                <div className="p-3 rounded-2xl bg-[#FF453A]/15 border border-[#FF453A]/40 text-[#FF453A] text-xs font-semibold flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{quickEditError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickEditError(null)}
                    className="p-0.5 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Workout Name & Notes input */}
              <div className="space-y-2 p-3.5 rounded-2xl bg-zinc-950 border border-zinc-850">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Workout Name
                  </label>
                  <input
                    type="text"
                    value={editingWorkout.name}
                    onChange={(e) =>
                      setEditingWorkout({ ...editingWorkout, name: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Session Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={editingWorkout.notes || ''}
                    placeholder="Reflections, cues, energy level..."
                    onChange={(e) =>
                      setEditingWorkout({ ...editingWorkout, notes: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Exercises List */}
              <div className="space-y-4">
                {editingWorkout.exercises.map((exercise, exIdx) => (
                  <div
                    key={exercise.id}
                    className="rounded-2xl bg-zinc-950 border border-zinc-850 p-4 space-y-3"
                  >
                    {/* Exercise Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-850">
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          {exercise.exerciseName}
                        </h4>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400">
                          {exercise.category}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddSetToExercise(exIdx)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-emerald-400 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Set</span>
                      </button>
                    </div>

                    {/* Sets Rows */}
                    <div className="space-y-2.5">
                      {exercise.sets.map((set, sIdx) => (
                        <div
                          key={set.id}
                          className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            {/* Set Number & Type Selector */}
                            <div className="flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-md bg-zinc-800 text-zinc-300 font-mono font-bold flex items-center justify-center text-[10px]">
                                {sIdx + 1}
                              </span>
                              <select
                                value={set.type}
                                onChange={(e) =>
                                  handleUpdateSet(exIdx, sIdx, {
                                    type: e.target.value as SetType,
                                  })
                                }
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border focus:outline-none ${
                                  set.type === 'warmup'
                                    ? 'bg-amber-950/40 text-amber-300 border-amber-800/80'
                                    : set.type === 'drop'
                                    ? 'bg-purple-950/40 text-purple-300 border-purple-800/80'
                                    : set.type === 'failure'
                                    ? 'bg-rose-950/40 text-rose-300 border-rose-800/80'
                                    : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                                }`}
                              >
                                <option value="normal">Normal</option>
                                <option value="warmup">Warm-up</option>
                                <option value="drop">Drop Set</option>
                                <option value="failure">Failure</option>
                              </select>
                            </div>

                            {/* Completed status checkmark toggle */}
                            <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-zinc-400 hover:text-zinc-200">
                              <input
                                type="checkbox"
                                checked={set.completed}
                                onChange={(e) =>
                                  handleUpdateSet(exIdx, sIdx, { completed: e.target.checked })
                                }
                                className="rounded bg-zinc-950 border-zinc-800 text-emerald-500 focus:ring-0"
                              />
                              <span>Completed</span>
                            </label>

                            {/* Delete Set */}
                            <button
                              type="button"
                              onClick={() => handleDeleteSetFromExercise(exIdx, sIdx)}
                              className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition"
                              title="Delete this set"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Weight, Reps & RPE Controls */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                            {/* Weight Stepper */}
                            <div>
                              <div className="text-[10px] text-zinc-400 font-semibold mb-1">
                                Weight ({unit})
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleStepWeight(exIdx, sIdx, -1)}
                                  className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 font-bold text-sm flex items-center justify-center transition active:scale-95"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  step={unit === 'lbs' ? 5 : 2.5}
                                  min={0}
                                  value={set.weight}
                                  onChange={(e) =>
                                    handleUpdateSet(exIdx, sIdx, {
                                      weight: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="flex-1 py-1 text-center rounded-lg bg-zinc-950 border border-zinc-800 text-sm font-mono font-bold text-white focus:outline-none focus:border-emerald-500 tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleStepWeight(exIdx, sIdx, 1)}
                                  className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 font-bold text-sm flex items-center justify-center transition active:scale-95"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Reps Stepper */}
                            <div>
                              <div className="text-[10px] text-zinc-400 font-semibold mb-1">
                                Repetitions
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleStepReps(exIdx, sIdx, -1)}
                                  className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 font-bold text-sm flex items-center justify-center transition active:scale-95"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={999}
                                  value={set.reps}
                                  onChange={(e) =>
                                    handleUpdateSet(exIdx, sIdx, {
                                      reps: parseInt(e.target.value, 10) || 0,
                                    })
                                  }
                                  className="flex-1 py-1 text-center rounded-lg bg-zinc-950 border border-zinc-800 text-sm font-mono font-bold text-white focus:outline-none focus:border-emerald-500 tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleStepReps(exIdx, sIdx, 1)}
                                  className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 font-bold text-sm flex items-center justify-center transition active:scale-95"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* RPE Selector */}
                            <div>
                              <div className="text-[10px] text-zinc-400 font-semibold mb-1 flex items-center justify-between">
                                <span>RPE (Intensity)</span>
                                {set.rpe && (
                                  <span className="text-[9px] text-purple-400 font-bold">
                                    @{set.rpe}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center h-8">
                                <select
                                  value={set.rpe !== undefined ? set.rpe : ''}
                                  onChange={(e) =>
                                    handleUpdateSet(exIdx, sIdx, {
                                      rpe: e.target.value ? parseFloat(e.target.value) : undefined,
                                    })
                                  }
                                  className={`w-full h-full px-2 text-center rounded-lg bg-zinc-950 border text-xs font-mono font-bold focus:outline-none focus:border-purple-500 ${
                                    set.rpe
                                      ? set.rpe >= 10
                                        ? 'text-rose-400 border-rose-800/80 bg-rose-950/20'
                                        : set.rpe >= 9
                                        ? 'text-amber-400 border-amber-800/80 bg-amber-950/20'
                                        : set.rpe >= 8
                                        ? 'text-emerald-400 border-emerald-800/80 bg-emerald-950/20'
                                        : 'text-teal-400 border-teal-800/80 bg-teal-950/20'
                                      : 'text-zinc-500 border-zinc-800'
                                  }`}
                                >
                                  <option value="">No RPE</option>
                                  <option value="10">@10 - Max Effort (0 RIR)</option>
                                  <option value="9.5">@9.5 - 0-1 RIR</option>
                                  <option value="9">@9 - 1 RIR</option>
                                  <option value="8.5">@8.5 - 1-2 RIR</option>
                                  <option value="8">@8 - 2 RIR</option>
                                  <option value="7.5">@7.5 - 2-3 RIR</option>
                                  <option value="7">@7 - 3 RIR</option>
                                  <option value="6.5">@6.5 - 3-4 RIR</option>
                                  <option value="6">@6 - 4+ RIR</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Set Note field */}
                          <div className="pt-1">
                            <input
                              type="text"
                              value={set.notes || ''}
                              placeholder="Per-set cue, technical note, or RPE..."
                              onChange={(e) =>
                                handleUpdateSet(exIdx, sIdx, { notes: e.target.value })
                              }
                              className="w-full px-2.5 py-1 text-[11px] rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Action Footer */}
            <div className="p-4 px-5 border-t border-zinc-800 bg-zinc-950 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditingWorkout(null)}
                className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white rounded-xl transition"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveQuickEdit}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-xs font-bold text-white shadow-lg transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Adjustments</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
