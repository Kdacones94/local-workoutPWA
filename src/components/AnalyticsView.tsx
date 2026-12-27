import React, { useState } from 'react';
import {
  Trophy,
  TrendingUp,
  Calculator,
  Dumbbell,
  Calendar,
  Flame,
  Clock,
  Zap,
  BarChart2,
  Activity,
  Layers,
  HelpCircle,
} from 'lucide-react';
import { Exercise, Workout } from '../types';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import {
  calculate1RMEpley,
  calculate1RMBrzycki,
  calculateEstimated1RM,
  calculateWorkoutVolume,
  calculateWorkingVolume,
  calculateEstimatedCalories,
  aggregateTimeframeAnalytics,
  getMuscleHeatmapData30Days,
  TimeframeDataPoint,
} from '../lib/calculations';
import { MuscleHeatmap } from './MuscleHeatmap';
import { BodyWeightTracker } from './BodyWeightTracker';
import { DataExplorerPanel } from './DataExplorerPanel';
import type { HelpSectionId } from './HelpGuideModal';
import { Routine, UserPreferences } from '../types';
import { LocalStorageManager } from '../lib/storage';

interface AnalyticsViewProps {
  workouts: Workout[];
  exercises: Exercise[];
  unit: 'lbs' | 'kg';
  preferences?: UserPreferences;
  onStartRoutine?: (routine: Routine) => void;
  onRoutineCreated?: () => void;
  onOpenHelp?: (section?: HelpSectionId) => void;
}

type TimeframeOption = 'weekly' | 'monthly' | 'yearly';
type MetricOption = 'volume' | 'calories' | 'duration';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  workouts,
  exercises,
  unit,
  preferences,
  onStartRoutine,
  onRoutineCreated,
  onOpenHelp,
}) => {
  const activePrefs = preferences || LocalStorageManager.getPreferences();
  const trackBodyWeightEnabled = activePrefs.trackBodyWeight !== false;

  const [analyticsTab, setAnalyticsTab] = useState<'explorer' | 'overview'>('explorer');

  // Chart View Mode: Overall Training Volume vs Specific Exercise Progression
  const [chartViewMode, setChartViewMode] = useState<'volume' | 'exercise'>('volume');
  const [chartType, setChartType] = useState<'area' | 'line'>('area');

  // Timeframe and Metric state for Overall Volume
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeOption>('monthly');
  const [selectedMetric, setSelectedMetric] = useState<MetricOption>('volume');
  const [exerciseHistoryLimit, setExerciseHistoryLimit] = useState<'10' | '20' | 'all'>('20');

  // Warm-up Exclusion Toggle
  const [excludeWarmupFromVolume, setExcludeWarmupFromVolume] = useState<boolean>(true);

  // 1RM Calculator State
  const [calcWeight, setCalcWeight] = useState<number>(unit === 'kg' ? 100 : 225);
  const [calcReps, setCalcReps] = useState<number>(5);
  const [selectedFormula, setSelectedFormula] = useState<'epley' | 'brzycki' | 'average'>('average');

  // Exercise PR Selector
  const [selectedExId, setSelectedExId] = useState<string>('ex_bench_press_barbell');

  // Aggregated Timeframe Series Data
  const timeframeData = aggregateTimeframeAnalytics(
    workouts,
    selectedTimeframe,
    excludeWarmupFromVolume
  );

  // 30-Day Muscle Heatmap Data
  const heatmapData = getMuscleHeatmapData30Days(workouts, excludeWarmupFromVolume);

  // Overall Totals
  let totalVolumeAllTime = 0;
  let totalCaloriesAllTime = 0;
  let totalSetsAllTime = 0;
  let totalDurationMinutesAllTime = 0;

  workouts.forEach((w) => {
    totalDurationMinutesAllTime += Math.round((w.durationSeconds || 0) / 60);
    totalCaloriesAllTime += calculateEstimatedCalories(w);
    w.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed && s.weight > 0 && s.reps > 0) {
          totalSetsAllTime++;
          if (!excludeWarmupFromVolume || s.type !== 'warmup') {
            totalVolumeAllTime += s.weight * s.reps;
          }
        }
      });
    });
  });

  // Calculate 1RM for calculator tool
  const epley1RM = calculate1RMEpley(calcWeight, calcReps);
  const brzycki1RM = calculate1RMBrzycki(calcWeight, calcReps);
  const avg1RM = calculateEstimated1RM(calcWeight, calcReps);

  const active1RM =
    selectedFormula === 'epley'
      ? epley1RM
      : selectedFormula === 'brzycki'
      ? brzycki1RM
      : avg1RM;

  // Percentage table (95% to 60%)
  const percentageTable = [
    { percent: 100, reps: 1 },
    { percent: 95, reps: 2 },
    { percent: 90, reps: 4 },
    { percent: 85, reps: 6 },
    { percent: 80, reps: 8 },
    { percent: 75, reps: 10 },
    { percent: 70, reps: 12 },
  ].map((item) => ({
    ...item,
    weight:
      Math.round((active1RM * (item.percent / 100)) / (unit === 'lbs' ? 5 : 2.5)) *
      (unit === 'lbs' ? 5 : 2.5),
  }));

  // Selected exercise PR and progression data
  const selectedExerciseMeta = exercises.find((e) => e.id === selectedExId);
  const exerciseHistory: {
    date: string;
    formattedDate: string;
    workoutName: string;
    maxWeight: number;
    maxReps: number;
    estimated1RM: number;
    volume: number;
  }[] = [];

  workouts.forEach((w) => {
    const exEntry = w.exercises.find(
      (e) =>
        e.exerciseId === selectedExId ||
        (selectedExerciseMeta && e.exerciseName.toLowerCase() === selectedExerciseMeta.name.toLowerCase())
    );
    if (exEntry) {
      const completedSets = exEntry.sets.filter((s) => s.completed && s.weight > 0);
      if (completedSets.length > 0) {
        let maxW = 0;
        let repsAtMaxW = 0;
        let best1RM = 0;
        let totalExVol = 0;

        completedSets.forEach((s) => {
          if (!excludeWarmupFromVolume || s.type !== 'warmup') {
            totalExVol += s.weight * s.reps;
          }
          if (s.weight > maxW) {
            maxW = s.weight;
            repsAtMaxW = s.reps;
          }
          const e1rm = calculate1RMBrzycki(s.weight, s.reps);
          if (e1rm > best1RM) best1RM = e1rm;
        });

        const d = new Date(w.startTime);
        exerciseHistory.push({
          date: w.startTime.slice(0, 10),
          formattedDate: isNaN(d.getTime())
            ? w.startTime.slice(5, 10)
            : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          workoutName: w.name || 'Workout',
          maxWeight: maxW,
          maxReps: repsAtMaxW,
          estimated1RM: best1RM,
          volume: totalExVol,
        });
      }
    }
  });

  exerciseHistory.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const displayedExerciseHistory =
    exerciseHistoryLimit === 'all'
      ? exerciseHistory
      : exerciseHistory.slice(-parseInt(exerciseHistoryLimit, 10));

  const allTimeMaxWeight = exerciseHistory.reduce(
    (max, h) => (h.maxWeight > max ? h.maxWeight : max),
    0
  );
  const allTimeEstimated1RM = exerciseHistory.reduce(
    (max, h) => (h.estimated1RM > max ? h.estimated1RM : max),
    0
  );

  // Maximum value for bar scaling in charts
  const maxChartVal = Math.max(
    1,
    ...timeframeData.map((d) =>
      selectedMetric === 'volume'
        ? d.volume
        : selectedMetric === 'calories'
        ? d.calories
        : d.durationMinutes
    )
  );

  return (
    <div className="pb-32 max-w-3xl mx-auto px-4 pt-4 space-y-6">
      {/* Top Banner Stats */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold text-white">Training Analytics</h2>
          <button
            onClick={() => setExcludeWarmupFromVolume(!excludeWarmupFromVolume)}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-xl border transition ${
              excludeWarmupFromVolume
                ? 'bg-amber-950/40 text-amber-300 border-amber-800/80'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
            }`}
            title="Toggle whether Warm-up sets are excluded from volume charts"
          >
            <span>{excludeWarmupFromVolume ? 'Warm-ups Excluded' : 'All Sets Included'}</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {/* Total Volume */}
          <div className="p-3 rounded-2xl ios-glass text-center">
            <Flame className="w-4 h-4 text-[#10b981] mx-auto mb-1" />
            <div className="text-[10px] font-medium text-zinc-400">
              {excludeWarmupFromVolume ? 'Work Volume' : 'Total Volume'}
            </div>
            <div className="text-sm font-extrabold font-mono text-white mt-0.5 tabular-nums">
              {totalVolumeAllTime >= 1000000
                ? `${(totalVolumeAllTime / 1000000).toFixed(1)}M`
                : totalVolumeAllTime >= 1000
                ? `${(totalVolumeAllTime / 1000).toFixed(1)}k`
                : totalVolumeAllTime}
            </div>
            <div className="text-[10px] text-zinc-500">{unit}</div>
          </div>

          {/* Calories Burned */}
          <div className="p-3 rounded-2xl ios-glass text-center">
            <Zap className="w-4 h-4 text-[#FF9F0A] mx-auto mb-1" />
            <div className="text-[10px] font-medium text-zinc-400">Calories</div>
            <div className="text-sm font-extrabold font-mono text-white mt-0.5 tabular-nums">
              {totalCaloriesAllTime >= 1000
                ? `${(totalCaloriesAllTime / 1000).toFixed(1)}k`
                : totalCaloriesAllTime}
            </div>
            <div className="text-[10px] text-zinc-500">kcal</div>
          </div>

          {/* Duration */}
          <div className="p-3 rounded-2xl ios-glass text-center">
            <Clock className="w-4 h-4 text-[#30D158] mx-auto mb-1" />
            <div className="text-[10px] font-medium text-zinc-400">Duration</div>
            <div className="text-sm font-extrabold font-mono text-white mt-0.5 tabular-nums">
              {Math.round((totalDurationMinutesAllTime / 60) * 10) / 10}
            </div>
            <div className="text-[10px] text-zinc-500">hours</div>
          </div>

          {/* Workouts */}
          <div className="p-3 rounded-2xl ios-glass text-center">
            <Trophy className="w-4 h-4 text-[#34d399] mx-auto mb-1" />
            <div className="text-[10px] font-medium text-zinc-400">Workouts</div>
            <div className="text-sm font-extrabold font-mono text-white mt-0.5 tabular-nums">
              {workouts.length}
            </div>
            <div className="text-[10px] text-zinc-500">{totalSetsAllTime} sets</div>
          </div>
        </div>
      </div>

      {/* ANALYTICS SUB-VIEW SEGMENTED SWITCHER */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl ios-glass-subtle">
        <button
          type="button"
          onClick={() => setAnalyticsTab('explorer')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold transition ${
            analyticsTab === 'explorer'
              ? 'bg-[#059669] text-white shadow-sm'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          1RM Projections & Data Explorer
        </button>
        <button
          type="button"
          onClick={() => setAnalyticsTab('overview')}
          className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold transition ${
            analyticsTab === 'overview'
              ? 'bg-[#059669] text-white shadow-sm'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          Volume, Body Weight & PRs
        </button>
      </div>

      {analyticsTab === 'explorer' ? (
        <DataExplorerPanel
          workouts={workouts}
          exercises={exercises}
          unit={unit}
          onStartRoutine={onStartRoutine}
          onRoutineCreated={onRoutineCreated}
          onOpenHelp={onOpenHelp}
        />
      ) : (
        <>
      {/* SECTION 1: INTERACTIVE RECHARTS PROGRESS CHARTS */}
      <div className="rounded-3xl ios-glass p-5 space-y-4">
        {/* Progress Charts Header & View Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                Progress Charts
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  Interactive
                </span>
              </h3>
              <p className="text-[11px] text-zinc-400">
                Visualize volume trends and exercise strength curves over time
              </p>
            </div>
          </div>

          {/* Chart Mode Switcher: Overall Volume vs Exercise Progression */}
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartViewMode('volume')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                chartViewMode === 'volume'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Overall Volume</span>
            </button>
            <button
              type="button"
              onClick={() => setChartViewMode('exercise')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                chartViewMode === 'exercise'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Exercise Curves</span>
            </button>
          </div>
        </div>

        {/* OVERALL VOLUME VIEW CONTROLS */}
        {chartViewMode === 'volume' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {/* Metric Selector Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedMetric('volume')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedMetric === 'volume'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Weight Lifted ({unit})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMetric('calories')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedMetric === 'calories'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Calories (kcal)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMetric('duration')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                    selectedMetric === 'duration'
                      ? 'bg-teal-500/20 text-teal-400 border border-teal-500/40'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Duration (mins)</span>
                </button>
              </div>

              {/* Timeframe & Visual Style Options */}
              <div className="flex items-center gap-2 self-start sm:self-auto">
                {/* Timeframe Select */}
                <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs font-semibold">
                  {(['weekly', 'monthly', 'yearly'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setSelectedTimeframe(tf)}
                      className={`px-2.5 py-1 rounded-lg capitalize transition ${
                        selectedTimeframe === tf
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>

                {/* Area vs Line Toggle */}
                <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setChartType('area')}
                    className={`px-2 py-1 rounded-lg font-medium transition ${
                      chartType === 'area'
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                    title="Area Chart with Gradient"
                  >
                    Area
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('line')}
                    className={`px-2 py-1 rounded-lg font-medium transition ${
                      chartType === 'line'
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                    title="Clean Line Chart"
                  >
                    Line
                  </button>
                </div>
              </div>
            </div>

            {/* Recharts Volume Chart Canvas */}
            <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80">
              {timeframeData.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-xs text-zinc-500 space-y-1">
                  <TrendingUp className="w-6 h-6 text-zinc-600 mb-1" />
                  <span>No workout volume recorded for this timeframe yet.</span>
                  <span className="text-[11px] text-zinc-600">Complete a workout session to see your progress curve.</span>
                </div>
              ) : (
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartType === 'area' ? (
                      <AreaChart
                        data={timeframeData}
                        margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="volGrad_volume" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                          </linearGradient>
                          <linearGradient id="volGrad_calories" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#fbbf24" stopOpacity={0.0} />
                          </linearGradient>
                          <linearGradient id="volGrad_duration" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                        <XAxis
                          dataKey="label"
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={{ stroke: '#27272a' }}
                        />
                        <YAxis
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={{ stroke: '#27272a' }}
                          tickFormatter={(val) =>
                            val >= 1000000
                              ? `${(val / 1000000).toFixed(1)}M`
                              : val >= 1000
                              ? `${(val / 1000).toFixed(0)}k`
                              : val
                          }
                        />
                        <RechartsTooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload as TimeframeDataPoint;
                              return (
                                <div className="p-3 bg-zinc-950/95 border border-zinc-700 rounded-2xl shadow-2xl backdrop-blur-md text-xs font-mono space-y-1 z-50 min-w-[170px]">
                                  <div className="font-bold text-white text-sm pb-1 border-b border-zinc-800 flex items-center justify-between">
                                    <span>{d.label}</span>
                                    <span className="text-[10px] text-zinc-400 font-sans">
                                      {d.workoutCount} {d.workoutCount === 1 ? 'workout' : 'workouts'}
                                    </span>
                                  </div>
                                  <div className="text-emerald-400 font-bold text-sm pt-0.5">
                                    {d.volume.toLocaleString()} {unit}{' '}
                                    <span className="text-zinc-500 text-[10px] font-normal">
                                      {excludeWarmupFromVolume ? 'work volume' : 'total volume'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-amber-400">
                                    <span className="text-zinc-500 font-sans">Calories:</span>
                                    <span>{d.calories.toLocaleString()} kcal</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-teal-400">
                                    <span className="text-zinc-500 font-sans">Duration:</span>
                                    <span>{d.durationMinutes} mins</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey={
                            selectedMetric === 'volume'
                              ? 'volume'
                              : selectedMetric === 'calories'
                              ? 'calories'
                              : 'durationMinutes'
                          }
                          stroke={
                            selectedMetric === 'volume'
                              ? '#10b981'
                              : selectedMetric === 'calories'
                              ? '#fbbf24'
                              : '#2dd4bf'
                          }
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill={`url(#volGrad_${selectedMetric})`}
                          activeDot={{
                            r: 6,
                            fill:
                              selectedMetric === 'volume'
                                ? '#10b981'
                                : selectedMetric === 'calories'
                                ? '#fbbf24'
                                : '#2dd4bf',
                            stroke: '#09090b',
                            strokeWidth: 2,
                          }}
                        />
                      </AreaChart>
                    ) : (
                      <LineChart
                        data={timeframeData}
                        margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                        <XAxis
                          dataKey="label"
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={{ stroke: '#27272a' }}
                        />
                        <YAxis
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={{ stroke: '#27272a' }}
                          tickFormatter={(val) =>
                            val >= 1000000
                              ? `${(val / 1000000).toFixed(1)}M`
                              : val >= 1000
                              ? `${(val / 1000).toFixed(0)}k`
                              : val
                          }
                        />
                        <RechartsTooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload as TimeframeDataPoint;
                              return (
                                <div className="p-3 bg-zinc-950/95 border border-zinc-700 rounded-2xl shadow-2xl backdrop-blur-md text-xs font-mono space-y-1 z-50 min-w-[170px]">
                                  <div className="font-bold text-white text-sm pb-1 border-b border-zinc-800 flex items-center justify-between">
                                    <span>{d.label}</span>
                                    <span className="text-[10px] text-zinc-400 font-sans">
                                      {d.workoutCount} {d.workoutCount === 1 ? 'workout' : 'workouts'}
                                    </span>
                                  </div>
                                  <div className="text-emerald-400 font-bold text-sm pt-0.5">
                                    {d.volume.toLocaleString()} {unit}{' '}
                                    <span className="text-zinc-500 text-[10px] font-normal">
                                      {excludeWarmupFromVolume ? 'work volume' : 'total volume'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-amber-400">
                                    <span className="text-zinc-500 font-sans">Calories:</span>
                                    <span>{d.calories.toLocaleString()} kcal</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-teal-400">
                                    <span className="text-zinc-500 font-sans">Duration:</span>
                                    <span>{d.durationMinutes} mins</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey={
                            selectedMetric === 'volume'
                              ? 'volume'
                              : selectedMetric === 'calories'
                              ? 'calories'
                              : 'durationMinutes'
                          }
                          stroke={
                            selectedMetric === 'volume'
                              ? '#10b981'
                              : selectedMetric === 'calories'
                              ? '#fbbf24'
                              : '#2dd4bf'
                          }
                          strokeWidth={2.5}
                          dot={{
                            r: 3.5,
                            fill:
                              selectedMetric === 'volume'
                                ? '#10b981'
                                : selectedMetric === 'calories'
                                ? '#fbbf24'
                                : '#2dd4bf',
                          }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    )}
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        ) : (
          /* EXERCISE PROGRESSION VIEW CONTROLS & CHART */
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Exercise Selector */}
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Select Exercise to Plot
                </label>
                <select
                  value={selectedExId}
                  onChange={(e) => setSelectedExId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                >
                  {exercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Sessions Window Filter */}
              <div className="self-start sm:self-end">
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  History Window
                </label>
                <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-xs font-semibold">
                  {(['10', '20', 'all'] as const).map((lim) => (
                    <button
                      key={lim}
                      type="button"
                      onClick={() => setExerciseHistoryLimit(lim)}
                      className={`px-3 py-1 rounded-lg capitalize transition ${
                        exerciseHistoryLimit === lim
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {lim === 'all' ? 'All' : `Last ${lim}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Exercise PR Badges */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="text-[10px] text-zinc-400 font-medium">All-Time Max</div>
                <div className="text-base font-bold font-mono text-white mt-0.5 tabular-nums">
                  {allTimeMaxWeight > 0 ? `${allTimeMaxWeight} ${unit}` : '--'}
                </div>
              </div>
              <div className="p-2.5 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="text-[10px] text-zinc-400 font-medium">Est. 1RM (Brzycki)</div>
                <div className="text-base font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">
                  {allTimeEstimated1RM > 0 ? `${allTimeEstimated1RM} ${unit}` : '--'}
                </div>
              </div>
              <div className="p-2.5 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="text-[10px] text-zinc-400 font-medium">Logged Sessions</div>
                <div className="text-base font-bold font-mono text-purple-400 mt-0.5 tabular-nums">
                  {exerciseHistory.length}
                </div>
              </div>
            </div>

            {/* Recharts Exercise Progression Line Chart */}
            <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80">
              {displayedExerciseHistory.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-xs text-zinc-500 space-y-1">
                  <Dumbbell className="w-6 h-6 text-zinc-600 mb-1" />
                  <span>No completed sessions recorded for {selectedExerciseMeta?.name || 'this exercise'} yet.</span>
                  <span className="text-[11px] text-zinc-600">Log this exercise in a workout to track your strength curve.</span>
                </div>
              ) : (
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={displayedExerciseHistory}
                      margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis
                        dataKey="formattedDate"
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        axisLine={{ stroke: '#27272a' }}
                      />
                      <YAxis
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        axisLine={{ stroke: '#27272a' }}
                        unit={` ${unit}`}
                      />
                      <RechartsTooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div className="p-3 bg-zinc-950/95 border border-zinc-700 rounded-2xl shadow-2xl backdrop-blur-md text-xs font-mono space-y-1.5 z-50 min-w-[190px]">
                                <div className="flex items-center justify-between gap-3 pb-1 border-b border-zinc-800">
                                  <span className="font-bold text-white text-sm">{d.formattedDate}</span>
                                  <span className="text-[10px] text-zinc-400 font-sans truncate max-w-[110px]">
                                    {d.workoutName}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 text-emerald-400">
                                  <span className="text-zinc-400 font-sans">Weight Lifted:</span>
                                  <span className="font-bold text-white text-sm">
                                    {d.maxWeight} {unit}
                                    {d.maxReps > 0 && (
                                      <span className="text-zinc-400 font-normal text-xs ml-1">
                                        × {d.maxReps}r
                                      </span>
                                    )}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 text-emerald-300">
                                  <span className="text-zinc-400 font-sans">Est. 1RM (Brzycki):</span>
                                  <span className="font-bold text-emerald-300 text-sm">
                                    {d.estimated1RM} {unit}
                                  </span>
                                </div>
                                {d.volume > 0 && (
                                  <div className="flex items-center justify-between gap-3 text-amber-400 text-[11px] pt-1 border-t border-zinc-900">
                                    <span className="text-zinc-500 font-sans">Session Volume:</span>
                                    <span>{d.volume.toLocaleString()} {unit}</span>
                                  </div>
                                )}
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                        iconType="circle"
                      />
                      <Line
                        name={`Max Weight Lifted (${unit})`}
                        type="monotone"
                        dataKey="maxWeight"
                        stroke="#34d399"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#34d399' }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        name={`Est. 1RM (${unit})`}
                        type="monotone"
                        dataKey="estimated1RM"
                        stroke="#10b981"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3.5, fill: '#10b981' }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* SECTION 2: BODY WEIGHT TRACKER & LONG-TERM TREND */}
      {trackBodyWeightEnabled && (
        <BodyWeightTracker unit={unit} />
      )}

      {/* SECTION 3: 30-DAY MUSCLE ACTIVITY HEATMAP */}
      <MuscleHeatmap heatmapData={heatmapData} unit={unit} />

      {/* SECTION 3: ONE REP MAX (1RM) CALCULATOR */}
      <div className="rounded-3xl ios-glass p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#10b981]" />
            <h3 className="text-base font-bold text-white">One Rep Max (1RM) Calculator</h3>
            {onOpenHelp && (
              <button
                type="button"
                onClick={() => onOpenHelp('terms')}
                className="p-1 rounded-full text-zinc-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition"
                title="Explain Epley & Brzycki 1RM formulas"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-[11px]">
            {(['average', 'epley', 'brzycki'] as const).map((form) => (
              <button
                key={form}
                onClick={() => setSelectedFormula(form)}
                className={`px-2 py-0.5 rounded-lg capitalize transition ${
                  selectedFormula === form
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {form}
              </button>
            ))}
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">
              Weight Lifted ({unit})
            </label>
            <input
              type="number"
              value={calcWeight}
              onChange={(e) => setCalcWeight(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white font-mono font-bold text-base focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">Reps Completed</label>
            <input
              type="number"
              value={calcReps}
              onChange={(e) => setCalcReps(parseInt(e.target.value, 10) || 1)}
              min={1}
              max={30}
              className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white font-mono font-bold text-base focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Result Callout */}
        <div className="p-4 rounded-2xl bg-zinc-950 border border-emerald-500/30 flex items-center justify-between">
          <div>
            <div className="text-xs text-zinc-400 font-medium">Estimated One Rep Max</div>
            <div className="text-2xl font-black text-emerald-400 font-mono tracking-tight tabular-nums mt-0.5">
              {active1RM} <span className="text-sm font-semibold">{unit}</span>
            </div>
          </div>
          <div className="text-right text-xs text-zinc-500">
            Formula: <span className="text-zinc-300 capitalize">{selectedFormula}</span>
          </div>
        </div>

        {/* Percentage Table */}
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Target Reps & Percentages
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
            {percentageTable.map((item) => (
              <div
                key={item.percent}
                className="p-2 rounded-xl bg-zinc-950 border border-zinc-800/80 text-center font-mono"
              >
                <div className="text-[10px] text-zinc-500 font-sans">{item.percent}%</div>
                <div className="text-xs font-bold text-zinc-200 mt-0.5">{item.weight}</div>
                <div className="text-[10px] text-emerald-400 mt-0.5">{item.reps}r</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 4: EXERCISE PERSONAL BESTS (PRs) */}
      <div className="rounded-3xl ios-glass p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#FF9F0A]" />
            <h3 className="text-base font-bold text-white">Personal Bests & Overload Curves</h3>
          </div>

          <select
            value={selectedExId}
            onChange={(e) => setSelectedExId(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
          >
            {exercises.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
        </div>

        {/* PR Stats for Selected Exercise */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800">
            <div className="text-xs text-zinc-400">All-Time Max Weight</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5 tabular-nums">
              {allTimeMaxWeight > 0 ? `${allTimeMaxWeight} ${unit}` : 'No sets logged'}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800">
            <div className="text-xs text-zinc-400">All-Time Estimated 1RM</div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">
              {allTimeEstimated1RM > 0 ? `${allTimeEstimated1RM} ${unit}` : 'No sets logged'}
            </div>
          </div>
        </div>

        {/* Progression Table */}
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Session History & Overload Curve
          </div>
          {exerciseHistory.length === 0 ? (
            <div className="text-center py-6 text-xs text-zinc-500 bg-zinc-950 rounded-2xl">
              No completed sets recorded yet for {selectedExerciseMeta?.name}.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {exerciseHistory.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 text-xs font-mono"
                >
                  <span className="text-zinc-400 font-sans">{h.date}</span>
                  <div className="flex items-center gap-4">
                    <span>
                      Max: <strong className="text-white">{h.maxWeight} {unit}</strong>
                    </span>
                    <span>
                      Est 1RM: <strong className="text-emerald-400">{h.estimated1RM} {unit}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
