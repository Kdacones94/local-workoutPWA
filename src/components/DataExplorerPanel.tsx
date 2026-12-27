import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  Flame,
  Layers,
  Play,
  RefreshCw,
  SlidersHorizontal,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import type { HelpSectionId } from './HelpGuideModal';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Exercise, Routine, Workout } from '../types';
import {
  buildPushPullVariationRoutine,
  classifySplitDay,
  computeAsymptoticProjection,
  evaluateMultiExerciseGoals,
  RepSchemeMode,
  SplitRecommendation,
} from '../lib/projections';
import { LocalStorageManager } from '../lib/storage';

interface DataExplorerPanelProps {
  workouts: Workout[];
  exercises: Exercise[];
  unit: 'lbs' | 'kg';
  onStartRoutine?: (routine: Routine) => void;
  onRoutineCreated?: () => void;
  onOpenHelp?: (section?: HelpSectionId) => void;
}

export const DataExplorerPanel: React.FC<DataExplorerPanelProps> = ({
  workouts,
  exercises,
  unit,
  onStartRoutine,
  onRoutineCreated,
  onOpenHelp,
}) => {
  const unitStep = unit === 'kg' ? 2.5 : 5;
  const defaultBaseline = unit === 'kg' ? 85 : 185;

  const [primaryExerciseId, setPrimaryExerciseId] = useState<string>(
    exercises[0]?.id || 'ex_bench_press_barbell'
  );
  const [customBaseline, setCustomBaseline] = useState<number>(defaultBaseline);
  const [goalIncrementPct, setGoalIncrementPct] = useState<number>(15);
  const [horizonWeeks, setHorizonWeeks] = useState<number>(24);
  const [sessionsPerWeek, setSessionsPerWeek] = useState<number>(3);
  const [split, setSplit] = useState<SplitRecommendation>('push_pull');
  const [repScheme, setRepScheme] = useState<RepSchemeMode>('low_rep_heavy');
  const [variationBoostPct, setVariationBoostPct] = useState<number>(14);
  const [showCurrentPath, setShowCurrentPath] = useState<boolean>(true);
  const [showOptimizedPath, setShowOptimizedPath] = useState<boolean>(true);
  const [selectedGoalIds, setSelectedGoalIds] = useState<Set<string>>(
    () => new Set(['ex_bench_press_barbell', 'ex_bent_over_row_barbell', 'ex_overhead_press_barbell', 'ex_deadlift_barbell'])
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const primaryExercise = useMemo(
    () =>
      exercises.find((e) => e.id === primaryExerciseId) ||
      exercises[0] || {
        id: 'ex_bench_press_barbell',
        name: 'Bench Press (Barbell)',
        category: 'Chest' as const,
        equipment: 'Barbell' as const,
      },
    [exercises, primaryExerciseId]
  );

  // Derive current baseline first to compute desired Goal 1RM cleanly
  const preliminaryAnalysis = useMemo(
    () =>
      computeAsymptoticProjection(workouts, primaryExercise, exercises, {
        exerciseId: primaryExercise.id,
        goalOneRM: customBaseline + unitStep * 4,
        horizonWeeks,
        sessionsPerWeek,
        split,
        repScheme,
        variationBoostPct,
        customBaseline1RM: customBaseline,
        unit,
      }),
    [workouts, primaryExercise, exercises, customBaseline, horizonWeeks, sessionsPerWeek, split, repScheme, variationBoostPct, unit, unitStep]
  );

  const computedGoal1RM = useMemo(() => {
    const raw = preliminaryAnalysis.current1RM * (1 + goalIncrementPct / 100);
    return Math.round(raw / unitStep) * unitStep;
  }, [preliminaryAnalysis.current1RM, goalIncrementPct, unitStep]);

  const analysis = useMemo(
    () =>
      computeAsymptoticProjection(workouts, primaryExercise, exercises, {
        exerciseId: primaryExercise.id,
        goalOneRM: computedGoal1RM,
        horizonWeeks,
        sessionsPerWeek,
        split,
        repScheme,
        variationBoostPct,
        customBaseline1RM: customBaseline,
        unit,
      }),
    [workouts, primaryExercise, exercises, computedGoal1RM, horizonWeeks, sessionsPerWeek, split, repScheme, variationBoostPct, customBaseline, unit]
  );

  // Multi-exercise goal comparison basket
  const chosenGoalExercises = useMemo(() => {
    const list = exercises.filter((e) => selectedGoalIds.has(e.id));
    return list.length > 0 ? list : [primaryExercise];
  }, [exercises, selectedGoalIds, primaryExercise]);

  const multiGoalRows = useMemo(
    () => evaluateMultiExerciseGoals(workouts, chosenGoalExercises, goalIncrementPct, unit),
    [workouts, chosenGoalExercises, goalIncrementPct, unit]
  );

  const toggleGoalExercise = (id: string) => {
    setSelectedGoalIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Find closest chart x-label to the Gainz Cliff so ReferenceLine snaps accurately to category axis
  const gainzCliffXLabel = useMemo(() => {
    const positivePoints = analysis.series.filter((p) => p.weekOffset > 0);
    if (positivePoints.length === 0) return undefined;
    let closest = positivePoints[0];
    let minDiff = Math.abs(closest.weekOffset - analysis.gainzCliffWeeks);
    for (const p of positivePoints) {
      const d = Math.abs(p.weekOffset - analysis.gainzCliffWeeks);
      if (d < minDiff) {
        minDiff = d;
        closest = p;
      }
    }
    return closest.label;
  }, [analysis.series, analysis.gainzCliffWeeks]);

  const handleSaveVariationRoutine = async (launchImmediately: boolean) => {
    const routine = buildPushPullVariationRoutine(
      primaryExercise,
      chosenGoalExercises,
      analysis,
      unit
    );
    await LocalStorageManager.saveRoutine(routine);
    onRoutineCreated?.();
    if (launchImmediately && onStartRoutine) {
      onStartRoutine(routine);
      return;
    }
    setSavedToast(`Saved "${routine.name}" to Routines`);
    setTimeout(() => setSavedToast(null), 3200);
  };

  const yDomainMax = useMemo(() => {
    const maxSeries = Math.max(
      analysis.goalTarget,
      analysis.asymptoteCeiling,
      ...analysis.series.map((p) => p.optimizedTrajectory1RM ?? p.currentTrajectory1RM ?? p.actual1RM ?? 0)
    );
    return Math.ceil((maxSeries * 1.06) / 10) * 10;
  }, [analysis]);

  const yDomainMin = useMemo(() => {
    const vals = analysis.series
      .map((p) => p.actual1RM ?? p.currentTrajectory1RM)
      .filter((v): v is number => v !== null && v > 0);
    const minVal = vals.length > 0 ? Math.min(...vals) : analysis.current1RM;
    return Math.max(0, Math.floor((minVal * 0.85) / 10) * 10);
  }, [analysis]);

  return (
    <div className="space-y-5">
      {/* HERO EXPLORATION CONTROLS */}
      <div className="rounded-3xl ios-glass p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#10b981]/15 text-[#34d399] flex items-center justify-center shrink-0">
              <Compass className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-base font-bold text-white tracking-tight">
                  Strength Projections &amp; Asymptote Explorer
                </h3>
                {onOpenHelp && (
                  <button
                    type="button"
                    onClick={() => onOpenHelp('math')}
                    className="p-1 rounded-full text-zinc-400 hover:text-[#34d399] hover:bg-white/10 transition"
                    title="Explain Gainz Cliff math, asymptotes, and terms"
                    aria-label="Explain Gainz Cliff math and terms"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                1RM saturation curve · The Gainz Cliff plateau detector · 6–8 week Push/Pull overload tuning
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>{analysis.historicalCount} logged sessions</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#34d399] font-semibold">
              {classifySplitDay(primaryExercise)} Split
            </span>
          </div>
        </div>

        <div className="px-3.5 py-2.5 rounded-2xl bg-black/45 border border-emerald-500/20 text-[11px] text-zinc-400 leading-relaxed flex items-start justify-between gap-2">
          <div>
            <strong className="text-emerald-400">Personal Analytics Disclaimer:</strong> Curves, The Gainz Cliff
            inflection estimates, and Push/Pull variation suggestions are mathematical distribution estimates built for
            personal gym tracking — not medical, physical therapy, or certified coaching advice.
          </div>
          {onOpenHelp && (
            <button
              type="button"
              onClick={() => onOpenHelp('math')}
              className="shrink-0 flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Math Guide</span>
            </button>
          )}
        </div>

        {/* Interactive Exploration Parameter Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {/* Primary Exercise Picker */}
          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">
              Target Compound Lift
            </label>
            <select
              value={primaryExercise.id}
              onChange={(e) => setPrimaryExerciseId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-2xl bg-black/50 border border-white/[0.1] text-xs font-semibold text-white focus:outline-none focus:border-[#10b981]"
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.category})
                </option>
              ))}
            </select>
          </div>

          {/* Goal Increase Target */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-semibold text-zinc-400">Goal 1RM Target</span>
              <span className="font-mono font-bold text-[#34d399] tabular-nums">
                {computedGoal1RM} {unit} (+{goalIncrementPct}%)
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={35}
              step={1}
              value={goalIncrementPct}
              onChange={(e) => setGoalIncrementPct(parseInt(e.target.value, 10))}
              className="w-full accent-[#10b981] cursor-pointer h-2 bg-white/10 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1 font-mono tabular-nums">
              <span>+5%</span>
              <span>Now: {analysis.current1RM} {unit}</span>
              <span>+35%</span>
            </div>
          </div>

          {/* Starting 1RM Override when unlogged OR Horizon */}
          {analysis.baselineSource === 'custom_or_default' ? (
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="font-semibold text-zinc-400">Starting 1RM Estimate</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {customBaseline} {unit}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step={unitStep}
                  min={20}
                  value={customBaseline}
                  onChange={(e) => setCustomBaseline(parseFloat(e.target.value) || defaultBaseline)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-2xl bg-black/50 border border-white/[0.1] text-xs font-mono font-bold text-white focus:outline-none focus:border-[#10b981]"
                />
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="font-semibold text-zinc-400">6–8w Variation Lift Boost</span>
                <span className="font-mono font-bold text-[#34d399] tabular-nums">
                  +{variationBoostPct}% ceiling
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                step={1}
                value={variationBoostPct}
                onChange={(e) => setVariationBoostPct(parseInt(e.target.value, 10))}
                className="w-full accent-[#10b981] cursor-pointer h-2 bg-white/10 rounded-lg"
              />
              <div className="flex justify-between text-[10px] text-zinc-500 mt-1 font-mono tabular-nums">
                <span>Conservative +6%</span>
                <span>Heavy +24%</span>
              </div>
            </div>
          )}
        </div>

        {/* Strategy & Time Horizon Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Split Style */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-zinc-400">
              Training Split Model
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/45 border border-white/[0.08]">
              {[
                { id: 'push_pull' as const, label: 'Push/Pull' },
                { id: 'push_pull_legs' as const, label: 'PPL' },
                { id: 'upper_lower' as const, label: 'Upper/Low' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSplit(opt.id)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-semibold transition ${
                    split === opt.id
                      ? 'bg-[#059669] text-white shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Intensity / Rep Zone */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-zinc-400">
              Rep & Intensity Focus
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/45 border border-white/[0.08]">
              {[
                { id: 'low_rep_heavy' as const, label: '4–6 Heavy' },
                { id: 'hypertrophy_moderate' as const, label: '8–12 Mod' },
                { id: 'metabolic_high' as const, label: '15+ Light' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRepScheme(opt.id)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-semibold transition ${
                    repScheme === opt.id
                      ? 'bg-[#30D158]/90 text-black font-bold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Horizon & Frequency */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-zinc-400">
              Horizon & Weekly Sessions
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/45 border border-white/[0.08]">
                {[12, 24, 36].map((wk) => (
                  <button
                    key={wk}
                    type="button"
                    onClick={() => setHorizonWeeks(wk)}
                    className={`min-h-[38px] rounded-xl text-[11px] font-mono font-semibold transition ${
                      horizonWeeks === wk
                        ? 'bg-white/15 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {wk}w
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 p-1 rounded-2xl bg-black/45 border border-white/[0.08]">
                {[2, 3, 4].map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setSessionsPerWeek(freq)}
                    className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-mono font-semibold transition ${
                      sessionsPerWeek === freq
                        ? 'bg-[#047857] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                    title={`${freq} sessions per week`}
                  >
                    {freq}×
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* KEY ANALYTICAL READOUTS: Current, Asymptote Ceiling, The Gainz Cliff, Time to Goal */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-2xl bg-black/45 border border-white/[0.07]">
            <div className="text-[11px] text-zinc-400">Current 1RM</div>
            <div className="text-lg font-extrabold font-mono text-white mt-0.5 tabular-nums">
              {analysis.current1RM} <span className="text-xs text-zinc-400">{unit}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              +{analysis.currentWeeklyGainRate} {unit}/wk slope
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/45 border border-white/[0.07]">
            <div className="text-[11px] text-zinc-400">Current Asymptote</div>
            <div className="text-lg font-extrabold font-mono text-[#FF9F0A] mt-0.5 tabular-nums">
              {analysis.asymptoteCeiling} <span className="text-xs text-zinc-400">{unit}</span>
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              Horizontal saturation limit
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/45 border border-[#FF453A]/30">
            <div className="flex items-center justify-between gap-1">
              <div className="text-[11px] text-zinc-300 font-medium">The Gainz Cliff</div>
              {onOpenHelp && (
                <button
                  type="button"
                  onClick={() => onOpenHelp('math')}
                  className="text-zinc-400 hover:text-[#FF453A] transition"
                  title="Calculates where gains taper off fast as muscles adapt to current stimulation"
                  aria-label="What is The Gainz Cliff?"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="text-lg font-extrabold font-mono text-[#FF453A] mt-0.5 tabular-nums">
              +{analysis.gainzCliffWeeks}w{' '}
              <span className="text-xs font-normal text-zinc-400">({analysis.gainzCliffDays}d)</span>
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Est. {analysis.gainzCliffDateLabel} · plateau inflection (75% taper)
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/45 border border-[#30D158]/30">
            <div className="text-[11px] text-zinc-300 font-medium">Goal Arrival (Push/Pull)</div>
            <div className="text-lg font-extrabold font-mono text-[#30D158] mt-0.5 tabular-nums">
              {analysis.weeksToGoalOptimized !== null
                ? `+${analysis.weeksToGoalOptimized}w`
                : `>${horizonWeeks}w`}
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Target {analysis.goalTarget} {unit}
            </div>
          </div>
        </div>

        {/* LAYER VISIBILITY TOGGLES + ASYMPTOTE GRAPH */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-zinc-300">
              1RM Progress vs Horizontal Asymptote &amp; Gainz Cliff Inflection
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowCurrentPath((v) => !v)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold transition border ${
                  showCurrentPath
                    ? 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/35'
                    : 'bg-black/40 text-zinc-500 border-white/[0.08]'
                }`}
              >
                Static Curve
              </button>
              <button
                type="button"
                onClick={() => setShowOptimizedPath((v) => !v)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold transition border ${
                  showOptimizedPath
                    ? 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/35'
                    : 'bg-black/40 text-zinc-500 border-white/[0.08]'
                }`}
              >
                6–8w Variation Curve
              </button>
            </div>
          </div>

          <div className="bg-black/60 p-4 rounded-2xl border border-white/[0.08]">
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={analysis.series}
                  margin={{ top: 14, right: 16, left: -4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#8e8e93"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                  />
                  <YAxis
                    domain={[yDomainMin, yDomainMax]}
                    stroke="#8e8e93"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                    unit={` ${unit}`}
                  />

                  {/* Horizontal Asymptote Ceiling */}
                  <ReferenceLine
                    y={analysis.asymptoteCeiling}
                    stroke="#FF9F0A"
                    strokeDasharray="6 4"
                    strokeWidth={1.5}
                    label={{
                      value: `Asymptote ${analysis.asymptoteCeiling} ${unit}`,
                      position: 'insideTopRight',
                      fill: '#FF9F0A',
                      fontSize: 10,
                    }}
                  />

                  {/* User Target Goal Line */}
                  <ReferenceLine
                    y={analysis.goalTarget}
                    stroke="#30D158"
                    strokeDasharray="3 3"
                    strokeWidth={1.2}
                    label={{
                      value: `Goal ${analysis.goalTarget} ${unit}`,
                      position: 'insideBottomRight',
                      fill: '#30D158',
                      fontSize: 10,
                    }}
                  />

                  {/* Gainz Cliff Vertical Inflection Marker where gains taper steeply */}
                  {gainzCliffXLabel && (
                    <ReferenceLine
                      x={gainzCliffXLabel}
                      stroke="#FF453A"
                      strokeDasharray="4 4"
                      strokeWidth={1.75}
                      label={{
                        value: `Gainz Cliff (${analysis.gainzCliffWeeks}w)`,
                        position: 'top',
                        fill: '#FF453A',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                  )}

                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload;
                      return (
                        <div className="p-3 rounded-2xl ios-glass text-xs font-mono space-y-1 min-w-[195px]">
                          <div className="font-bold text-white pb-1 border-b border-white/[0.08] flex justify-between">
                            <span>Timeline: {pt.label}</span>
                            <span className="text-zinc-400">
                              {pt.marginalGainPerWeek > 0 ? `+${pt.marginalGainPerWeek}/wk` : 'Logged'}
                            </span>
                          </div>
                          {pt.actual1RM !== null && (
                            <div className="flex justify-between text-[#34d399]">
                              <span className="font-sans text-zinc-400">Logged 1RM:</span>
                              <span className="font-bold">{pt.actual1RM} {unit}</span>
                            </div>
                          )}
                          {pt.currentTrajectory1RM !== null && (
                            <div className="flex justify-between text-[#FF9F0A]">
                              <span className="font-sans text-zinc-400">Same Stimulus:</span>
                              <span className="font-bold">{pt.currentTrajectory1RM} {unit}</span>
                            </div>
                          )}
                          {pt.optimizedTrajectory1RM !== null && (
                            <div className="flex justify-between text-[#6ee7b7]">
                              <span className="font-sans text-zinc-400">6–8w Push/Pull:</span>
                              <span className="font-bold">{pt.optimizedTrajectory1RM} {unit}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-[10px] text-zinc-400 pt-1 border-t border-white/[0.06]">
                            <span className="font-sans">Asymptote:</span>
                            <span>{pt.asymptoteCeiling} {unit}</span>
                          </div>
                        </div>
                      );
                    }}
                  />

                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} iconType="circle" />

                  <Line
                    name="Actual Logged Progress"
                    type="monotone"
                    dataKey="actual1RM"
                    stroke="#34d399"
                    strokeWidth={3}
                    dot={{ r: 4.5, fill: '#34d399', stroke: '#000', strokeWidth: 1.5 }}
                    connectNulls
                  />

                  {showCurrentPath && (
                    <Line
                      name="Projected (Current Stimulus → Asymptote)"
                      type="monotone"
                      dataKey="currentTrajectory1RM"
                      stroke="#FF9F0A"
                      strokeWidth={2.25}
                      dot={{ r: 3, fill: '#FF9F0A' }}
                      connectNulls
                    />
                  )}

                  {showOptimizedPath && (
                    <Line
                      name="Push/Pull + 6–8w Variation Path"
                      type="monotone"
                      dataKey="optimizedTrajectory1RM"
                      stroke="#6ee7b7"
                      strokeWidth={2.5}
                      strokeDasharray="5 3"
                      dot={{ r: 3, fill: '#6ee7b7' }}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* STIMULUS PRESCRIPTION AT THE GAINZ CLIFF & PUSH/PULL LOW-REP VOLUME EFFICIENCY */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card A: Gainz Cliff Plateau Action Plan */}
        <div className="rounded-3xl ios-glass p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FF453A]">
                <Flame className="w-4 h-4" />
                <span>Gainz Cliff Adaptation Insight · Week +{analysis.gainzCliffWeeks}</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">
                {analysis.primaryPrescription.headline}
              </h4>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            {analysis.primaryPrescription.summary}
          </p>

          <ul className="space-y-2 pt-1">
            {analysis.primaryPrescription.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-zinc-300 leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-[#10b981]/15 text-[#34d399] font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Card B: Low-Rep Heavy Push/Pull Volume Efficiency */}
        <div className="rounded-3xl ios-glass p-5 space-y-3.5">
          <div className="flex items-center gap-2 pb-3 border-b border-white/[0.08]">
            <Layers className="w-4 h-4 text-[#30D158]" />
            <div>
              <h4 className="text-sm font-bold text-white">
                {analysis.efficiencyComparison.recommendedSchemeLabel}
              </h4>
              <p className="text-[11px] text-zinc-400">
                High-weight tonnage efficiency per workout session
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-2xl bg-black/45 border border-white/[0.07]">
              <div className="text-[10px] text-zinc-400">Prescribed Load</div>
              <div className="text-base font-bold font-mono text-white mt-0.5 tabular-nums">
                {analysis.efficiencyComparison.targetWeight} {unit}
              </div>
              <div className="text-[10px] text-[#34d399] font-mono">
                {analysis.efficiencyComparison.targetSets}×{analysis.efficiencyComparison.targetReps} reps
              </div>
            </div>

            <div className="p-2.5 rounded-2xl bg-black/45 border border-white/[0.07]">
              <div className="text-[10px] text-zinc-400">Session Volume</div>
              <div className="text-base font-bold font-mono text-[#30D158] mt-0.5 tabular-nums">
                {analysis.efficiencyComparison.effectiveVolumePerSession.toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-500">{unit} effective</div>
            </div>

            <div className="p-2.5 rounded-2xl bg-black/45 border border-[#30D158]/30">
              <div className="text-[10px] text-zinc-400">Reps Saved</div>
              <div className="text-base font-bold font-mono text-[#30D158] mt-0.5 tabular-nums">
                -{analysis.efficiencyComparison.effortSavedPct}%
              </div>
              <div className="text-[10px] text-zinc-400 font-mono">
                {analysis.efficiencyComparison.totalRepsRequired} vs {analysis.efficiencyComparison.highRepEquivalentReps}r
              </div>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">
            Training a <strong className="text-white">Push / Pull split</strong> with{' '}
            <strong className="text-[#30D158]">
              {analysis.efficiencyComparison.targetSets}×{analysis.efficiencyComparison.targetReps} heavy sets
            </strong>{' '}
            delivers the exact same{' '}
            <strong className="text-white">
              {analysis.efficiencyComparison.effectiveVolumePerSession.toLocaleString()} {unit}
            </strong>{' '}
            of effective volume in{' '}
            <strong className="text-[#34d399]">
              {analysis.efficiencyComparison.totalRepsRequired} crisp reps
            </strong>{' '}
            instead of {analysis.efficiencyComparison.highRepEquivalentReps} high-fatigue light reps—producing peak mechanical tension with less systemic exhaustion.
          </p>
        </div>
      </div>

      {/* RECOMMENDED 6-8 WEEK VARIATIONS & CUSTOM GOAL BASKET BUILDER */}
      <div className="rounded-3xl ios-glass p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4.5 h-4.5 text-[#34d399]" />
            <div>
              <h4 className="text-sm font-bold text-white">
                Exercises to Include & 6–8 Week Variation Builder
              </h4>
              <p className="text-[11px] text-zinc-400">
                Include Push/Pull variations in your projection basket and launch a 6–8 week block
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSaveVariationRoutine(false)}
              className="min-h-[44px] px-4 py-2 rounded-2xl ios-glass-subtle hover:bg-white/10 text-xs font-semibold text-white transition active:scale-95"
            >
              Save Block Template
            </button>
            <button
              type="button"
              onClick={() => handleSaveVariationRoutine(true)}
              className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-2xl ios-btn-primary text-xs font-bold transition active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start 6–8w Push/Pull</span>
            </button>
          </div>
        </div>

        {savedToast && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#30D158]/15 border border-[#30D158]/35 text-[#30D158] text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedToast}</span>
          </div>
        )}

        {/* Recommended 6-8 Week Swaps & Paired Push/Pull Lifts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {analysis.recommendedExercises.map((rec) => {
            const isIncluded = selectedGoalIds.has(rec.exerciseId);
            return (
              <div
                key={rec.exerciseId}
                className={`p-3.5 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                  isIncluded
                    ? 'bg-[#10b981]/10 border-[#10b981]/40'
                    : 'bg-black/45 border-white/[0.08]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <span className="font-semibold text-[#34d399]">{rec.splitDay}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.durationWeeks}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.recommendedSetsReps}</span>
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">{rec.exerciseName}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleGoalExercise(rec.exerciseId)}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-[11px] font-bold transition shrink-0 ${
                      isIncluded
                        ? 'bg-[#30D158] text-black'
                        : 'bg-white/10 text-zinc-200 hover:bg-white/15'
                    }`}
                  >
                    {isIncluded ? 'Included' : '+ Include'}
                  </button>
                </div>

                <p className="text-[11px] text-zinc-400 leading-relaxed">{rec.rationale}</p>

                <div className="text-[10px] font-mono text-zinc-400 pt-1 border-t border-white/[0.06] flex justify-between">
                  <span>{rec.category}</span>
                  <span className="text-[#30D158]">{rec.intensityPercent1RM}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Custom Multi-Exercise Projection Portfolio Table */}
        <div className="pt-2 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#34d399]" />
              <span>Multi-Lift Projection Summary ({multiGoalRows.length} included exercises)</span>
            </div>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) toggleGoalExercise(e.target.value);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-black/50 border border-white/[0.1] text-[11px] font-semibold text-zinc-200 focus:outline-none focus:border-[#10b981]"
            >
              <option value="">+ Add/Remove Exercise in Explorer...</option>
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {selectedGoalIds.has(ex.id) ? '✓ ' : '+ '}
                  {ex.name} ({ex.category})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-black/45">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] text-[11px] text-zinc-400">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Exercise</th>
                  <th className="py-2.5 px-3 font-semibold">Split</th>
                  <th className="py-2.5 px-3 font-semibold">Now 1RM</th>
                  <th className="py-2.5 px-3 font-semibold">Asymptote</th>
                  <th className="py-2.5 px-3 font-semibold">Goal (+{goalIncrementPct}%)</th>
                  <th className="py-2.5 px-3 font-semibold">Gainz Cliff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                {multiGoalRows.map((row) => (
                  <tr key={row.exerciseId} className="hover:bg-white/[0.03] transition">
                    <td className="py-2.5 px-3 font-sans font-semibold text-white">
                      <button
                        type="button"
                        onClick={() => setPrimaryExerciseId(row.exerciseId)}
                        className="text-left hover:text-[#34d399] transition flex items-center gap-1"
                      >
                        <span>{row.exerciseName}</span>
                        <ArrowUpRight className="w-3 h-3 text-zinc-500" />
                      </button>
                    </td>
                    <td className="py-2.5 px-3 font-sans text-zinc-400">
                      {classifySplitDay({ name: row.exerciseName, category: row.category })}
                    </td>
                    <td className="py-2.5 px-3 text-white">{row.current1RM} {unit}</td>
                    <td className="py-2.5 px-3 text-[#FF9F0A]">{row.asymptote} {unit}</td>
                    <td className="py-2.5 px-3 text-[#30D158] font-bold">{row.goal1RM} {unit}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          row.status === 'Stimulus Decaying'
                            ? 'text-[#FF453A] font-bold'
                            : row.status === 'Approaching Plateau'
                            ? 'text-[#FF9F0A] font-semibold'
                            : 'text-[#30D158] font-semibold'
                        }
                      >
                        +{row.gainzCliffWeeks}w · {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
