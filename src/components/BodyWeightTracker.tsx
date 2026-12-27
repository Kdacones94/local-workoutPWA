import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Scale,
  Plus,
  TrendingDown,
  TrendingUp,
  Minus,
  Calendar,
  Clock,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
  Info,
  Check,
  Activity,
  Sparkles,
} from 'lucide-react';
import { BodyWeightEntry } from '../types';
import { LocalStorageManager, subscribeToStorage } from '../lib/storage';
import { localDateStamp } from '../lib/localDate';

interface BodyWeightTrackerProps {
  unit: 'lbs' | 'kg';
  onOpenSettings?: () => void;
}

type Timeframe = '1M' | '3M' | '6M' | '1Y' | 'All';

export const BodyWeightTracker: React.FC<BodyWeightTrackerProps> = ({ unit }) => {
  const [entries, setEntries] = useState<BodyWeightEntry[]>(() =>
    LocalStorageManager.getBodyWeightsSync()
  );
  const [selectedTimeframe, setSelectedTimeframe] = useState<Timeframe>('3M');
  const [isLogModalOpen, setIsLogModalOpen] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Form State for Logging Weigh-in
  const [formDate, setFormDate] = useState<string>(
    localDateStamp()
  );
  const [formWeight, setFormWeight] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [logStatusMessage, setLogStatusMessage] = useState<string | null>(null);
  const [logErrorMessage, setLogErrorMessage] = useState<string | null>(null);

  // Sync with storage events
  useEffect(() => {
    const unsubscribe = subscribeToStorage(() => {
      setEntries(LocalStorageManager.getBodyWeightsSync());
    });
    return () => unsubscribe();
  }, []);

  // Convert weight entry to active unit
  const convertToActiveUnit = (w: number, entryUnit: 'lbs' | 'kg'): number => {
    if (entryUnit === unit) return w;
    if (entryUnit === 'lbs' && unit === 'kg') return w * 0.45359237;
    if (entryUnit === 'kg' && unit === 'lbs') return w * 2.20462262;
    return w;
  };

  // Normalized and sorted entries
  const normalizedEntries = useMemo(() => {
    return entries
      .map((e) => ({
        ...e,
        displayWeight: parseFloat(convertToActiveUnit(e.weight, e.unit).toFixed(1)),
        timestamp: new Date(e.date).getTime(),
      }))
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [entries, unit]);

  // Compute 7-day Moving Average for each entry
  const entriesWithMA = useMemo(() => {
    return normalizedEntries.map((curr, idx, arr) => {
      const sevenDaysAgo = curr.timestamp - 7 * 24 * 3600 * 1000;
      const windowEntries = arr.filter(
        (item) => item.timestamp >= sevenDaysAgo && item.timestamp <= curr.timestamp
      );
      const avg =
        windowEntries.length > 0
          ? windowEntries.reduce((sum, item) => sum + item.displayWeight, 0) /
            windowEntries.length
          : curr.displayWeight;
      return {
        ...curr,
        movingAvg7: parseFloat(avg.toFixed(1)),
      };
    });
  }, [normalizedEntries]);

  // Filter based on selected timeframe
  const filteredEntries = useMemo(() => {
    if (entriesWithMA.length === 0) return [];
    if (selectedTimeframe === 'All') return entriesWithMA;

    const daysMap: Record<Timeframe, number> = {
      '1M': 30,
      '3M': 90,
      '6M': 180,
      '1Y': 365,
      All: 9999,
    };
    const cutoff = Date.now() - daysMap[selectedTimeframe] * 24 * 3600 * 1000;
    const filtered = entriesWithMA.filter((e) => e.timestamp >= cutoff);
    return filtered.length > 0 ? filtered : entriesWithMA.slice(-10);
  }, [entriesWithMA, selectedTimeframe]);

  // Key Summary Stats
  const latestEntry = normalizedEntries[normalizedEntries.length - 1];
  const firstInFiltered = filteredEntries[0];
  const latestInFiltered = filteredEntries[filteredEntries.length - 1];

  const currentWeight = latestEntry ? latestEntry.displayWeight : null;
  const currentMA = entriesWithMA.length > 0 ? entriesWithMA[entriesWithMA.length - 1].movingAvg7 : null;

  const netPeriodChange =
    firstInFiltered && latestInFiltered
      ? parseFloat((latestInFiltered.displayWeight - firstInFiltered.displayWeight).toFixed(1))
      : 0;

  const periodDays =
    firstInFiltered && latestInFiltered
      ? Math.max(1, Math.round((latestInFiltered.timestamp - firstInFiltered.timestamp) / (24 * 3600 * 1000)))
      : 1;

  const weeklyRate = parseFloat(((netPeriodChange / periodDays) * 7).toFixed(2));

  const minInPeriod =
    filteredEntries.length > 0
      ? Math.min(...filteredEntries.map((e) => e.displayWeight))
      : 0;
  const maxInPeriod =
    filteredEntries.length > 0
      ? Math.max(...filteredEntries.map((e) => e.displayWeight))
      : 0;

  // Set default initial weight in form based on latest entry
  const handleOpenLogModal = (overrideDate?: string) => {
    const todayStr = overrideDate || localDateStamp();
    setFormDate(todayStr);

    const existing = normalizedEntries.find((e) => e.date === todayStr);
    if (existing) {
      setFormWeight(existing.displayWeight.toString());
      setFormNotes(existing.notes || '');
    } else if (latestEntry) {
      setFormWeight(latestEntry.displayWeight.toString());
      setFormNotes('');
    } else {
      setFormWeight(unit === 'lbs' ? '175.0' : '75.0');
      setFormNotes('');
    }
    setLogStatusMessage(null);
    setIsLogModalOpen(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const weightVal = parseFloat(formWeight);
    if (isNaN(weightVal) || weightVal <= 0) {
      setLogErrorMessage('Please enter a valid positive body weight.');
      return;
    }
    setLogErrorMessage(null);

    const newEntry: BodyWeightEntry = {
      id: `bw_${formDate}_${Date.now()}`,
      date: formDate,
      weight: weightVal,
      unit: unit,
      notes: formNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    await LocalStorageManager.saveBodyWeight(newEntry);
    setLogStatusMessage(`Saved weigh-in of ${weightVal} ${unit} for ${formDate}!`);
    setTimeout(() => {
      setIsLogModalOpen(false);
      setLogStatusMessage(null);
    }, 600);
  };

  const handleDeleteEntry = async (id: string, _date: string) => {
    await LocalStorageManager.deleteBodyWeight(id);
  };

  // Adjust numeric input by step
  const handleStepFormWeight = (delta: number) => {
    const current = parseFloat(formWeight) || (unit === 'lbs' ? 175 : 75);
    const updated = Math.max(10, current + delta);
    setFormWeight(updated.toFixed(1));
  };

  // SVG Chart Geometry
  const svgWidth = 600;
  const svgHeight = 220;
  const padLeft = 46;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 32;

  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  const yRange = useMemo(() => {
    if (filteredEntries.length === 0) return { min: 150, max: 200 };
    const allVals = [
      ...filteredEntries.map((e) => e.displayWeight),
      ...filteredEntries.map((e) => e.movingAvg7),
    ];
    let min = Math.min(...allVals);
    let max = Math.max(...allVals);
    const spread = max - min;
    const buffer = spread > 0 ? Math.max(1.5, spread * 0.15) : 3;
    return {
      min: Math.floor(min - buffer),
      max: Math.ceil(max + buffer),
    };
  }, [filteredEntries]);

  const xCoords = useMemo(() => {
    if (filteredEntries.length === 0) return [];
    if (filteredEntries.length === 1) return [padLeft + chartW / 2];

    const minT = filteredEntries[0].timestamp;
    const maxT = filteredEntries[filteredEntries.length - 1].timestamp;
    const timeSpread = Math.max(1, maxT - minT);

    return filteredEntries.map((e) => {
      const frac = (e.timestamp - minT) / timeSpread;
      return padLeft + frac * chartW;
    });
  }, [filteredEntries, chartW, padLeft]);

  const getYCoord = (val: number) => {
    const range = Math.max(1, yRange.max - yRange.min);
    const frac = (val - yRange.min) / range;
    return padTop + chartH - frac * chartH;
  };

  // Generate SVG path strings
  const linePoints = filteredEntries.map((e, idx) => ({
    x: xCoords[idx] || padLeft,
    y: getYCoord(e.displayWeight),
  }));

  const maPoints = filteredEntries.map((e, idx) => ({
    x: xCoords[idx] || padLeft,
    y: getYCoord(e.movingAvg7),
  }));

  const generateSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) / 2;
      d += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const linePath = generateSmoothPath(linePoints);
  const maPath = generateSmoothPath(maPoints);

  const areaPath =
    linePoints.length > 1
      ? `${linePath} L ${linePoints[linePoints.length - 1].x} ${padTop + chartH} L ${
          linePoints[0].x
        } ${padTop + chartH} Z`
      : '';

  // Y-axis tick marks (3 to 4 ticks)
  const yTicks = useMemo(() => {
    const step = Math.max(1, Math.round((yRange.max - yRange.min) / 3));
    const ticks: number[] = [];
    for (let v = yRange.min; v <= yRange.max; v += step) {
      ticks.push(v);
    }
    return ticks;
  }, [yRange]);

  const activeHoveredPoint =
    hoveredIndex !== null && filteredEntries[hoveredIndex]
      ? {
          entry: filteredEntries[hoveredIndex],
          x: linePoints[hoveredIndex]?.x ?? padLeft,
          y: linePoints[hoveredIndex]?.y ?? padTop,
        }
      : null;

  return (
    <div className="rounded-3xl ios-glass p-5 space-y-4">
      {/* CARD HEADER */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              Body Weight Trend
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                Live
              </span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Daily weigh-in tracker & 7-day smoothed trend line
            </p>
          </div>
        </div>

        {/* Action Button: Log Today */}
        <button
          type="button"
          onClick={() => handleOpenLogModal()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-xs font-bold text-white shadow-sm transition shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Log Weight</span>
        </button>
      </div>

      {/* METRICS ROW */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Metric 1: Current Weight */}
        <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-850">
          <div className="text-[11px] font-medium text-zinc-400">Current Weight</div>
          <div className="text-xl font-black text-white font-mono mt-0.5 tabular-nums">
            {currentWeight !== null ? (
              <>
                {currentWeight}{' '}
                <span className="text-xs font-semibold text-emerald-400">{unit}</span>
              </>
            ) : (
              '--'
            )}
          </div>
          <div className="text-[10px] text-zinc-500 truncate mt-0.5">
            {latestEntry ? latestEntry.date : 'No weigh-ins yet'}
          </div>
        </div>

        {/* Metric 2: 7-Day Moving Avg */}
        <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-850">
          <div className="text-[11px] font-medium text-zinc-400">7-Day Moving Avg</div>
          <div className="text-xl font-black text-emerald-400 font-mono mt-0.5 tabular-nums">
            {currentMA !== null ? (
              <>
                {currentMA}{' '}
                <span className="text-xs font-semibold text-zinc-400">{unit}</span>
              </>
            ) : (
              '--'
            )}
          </div>
          <div className="text-[10px] text-zinc-500 truncate mt-0.5">
            Smooth water fluctuations
          </div>
        </div>

        {/* Metric 3: Timeframe Change */}
        <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-850">
          <div className="text-[11px] font-medium text-zinc-400">
            {selectedTimeframe} Change
          </div>
          <div
            className={`text-xl font-black font-mono mt-0.5 tabular-nums flex items-center gap-1 ${
              netPeriodChange < 0
                ? 'text-emerald-400'
                : netPeriodChange > 0
                ? 'text-amber-400'
                : 'text-zinc-300'
            }`}
          >
            {netPeriodChange < 0 ? (
              <TrendingDown className="w-4 h-4 inline" />
            ) : netPeriodChange > 0 ? (
              <TrendingUp className="w-4 h-4 inline" />
            ) : null}
            <span>
              {netPeriodChange > 0 ? `+${netPeriodChange}` : netPeriodChange} {unit}
            </span>
          </div>
          <div className="text-[10px] text-zinc-500 truncate mt-0.5">
            {weeklyRate !== 0 ? `${weeklyRate > 0 ? '+' : ''}${weeklyRate} ${unit}/wk` : '--'}
          </div>
        </div>

        {/* Metric 4: Min / Max */}
        <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-850">
          <div className="text-[11px] font-medium text-zinc-400">Range ({selectedTimeframe})</div>
          <div className="text-sm font-bold font-mono text-zinc-200 mt-1 tabular-nums">
            <span className="text-emerald-400">{minInPeriod}</span> -{' '}
            <span className="text-amber-400">{maxInPeriod}</span> {unit}
          </div>
          <div className="text-[10px] text-zinc-500 truncate mt-1">
            {filteredEntries.length} recorded weigh-ins
          </div>
        </div>
      </div>

      {/* TIMEFRAME SELECTOR & LEGEND */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
        {/* Timeframe Pills */}
        <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-zinc-800 w-fit">
          {(['1M', '3M', '6M', '1Y', 'All'] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setSelectedTimeframe(tf);
                setHoveredIndex(null);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                selectedTimeframe === tf
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-400 rounded-full inline-block" />
            <span>Daily Weigh-in</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-amber-400 border-b border-dashed border-amber-400 inline-block" />
            <span>7-Day Moving Avg</span>
          </div>
        </div>
      </div>

      {/* SVG LINE CHART CANVAS */}
      <div className="relative bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center text-center p-6 space-y-2">
            <Scale className="w-8 h-8 text-zinc-600 animate-pulse" />
            <p className="text-xs text-zinc-400 font-medium">
              No body weight entries recorded in this timeframe.
            </p>
            <button
              type="button"
              onClick={() => handleOpenLogModal()}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white shadow hover:bg-emerald-500 transition"
            >
              Log First Weigh-in
            </button>
          </div>
        ) : (
          <div>
            {/* Active Hover / Touch Tooltip Callout */}
            <div className="min-h-8 flex items-center justify-between text-xs px-1 mb-2">
              {activeHoveredPoint ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white font-mono">
                      {activeHoveredPoint.entry.date}
                    </span>
                    {activeHoveredPoint.entry.notes && (
                      <span className="text-[10px] text-zinc-400 italic bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-800 truncate max-w-[150px]">
                        "{activeHoveredPoint.entry.notes}"
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono">
                    <span className="text-emerald-400 font-black">
                      {activeHoveredPoint.entry.displayWeight} {unit}
                    </span>
                    <span className="text-[11px] text-amber-400">
                      7d Avg: {activeHoveredPoint.entry.movingAvg7} {unit}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  <span>Tap or hover along the curve to inspect daily weigh-ins and notes</span>
                </div>
              )}
            </div>

            {/* SVG Chart */}
            <div className="relative w-full aspect-[21/9] min-h-[190px]">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-full overflow-visible select-none"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="bwFillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                    <stop offset="90%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Y-Axis Horizontal Grid Lines & Labels */}
                {yTicks.map((tick) => {
                  const y = getYCoord(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="#27272a"
                        strokeDasharray="2 3"
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 6}
                        y={y + 3}
                        textAnchor="end"
                        className="text-[10px] font-mono fill-zinc-500 font-semibold"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* Area Gradient Fill */}
                {areaPath && <path d={areaPath} fill="url(#bwFillGrad)" />}

                {/* 7-Day Moving Average Line (Smoothed Amber Dashed) */}
                {maPath && (
                  <path
                    d={maPath}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                    className="opacity-80"
                  />
                )}

                {/* Primary Daily Weigh-in Line (Crisp Emerald) */}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Data Points and Touch Targets */}
                {filteredEntries.map((e, idx) => {
                  const pt = linePoints[idx];
                  if (!pt) return null;
                  const isHovered = hoveredIndex === idx;

                  return (
                    <g key={e.id || idx}>
                      {/* Outer glow ring when hovered */}
                      {isHovered && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="7"
                          fill="#10b981"
                          fillOpacity="0.3"
                          className="animate-ping"
                        />
                      )}
                      {/* Visible Dot */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 4.5 : 2.5}
                        fill={isHovered ? '#34d399' : '#10b981'}
                        stroke="#09090b"
                        strokeWidth="1.5"
                        className="transition-all duration-150"
                      />
                      {/* Invisible Larger Touch Target */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="16"
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIndex(idx)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        onClick={() => setHoveredIndex(idx)}
                      />
                    </g>
                  );
                })}

                {/* Scrubber vertical line when hovering */}
                {activeHoveredPoint && (
                  <line
                    x1={activeHoveredPoint.x}
                    y1={padTop}
                    x2={activeHoveredPoint.x}
                    y2={padTop + chartH}
                    stroke="#34d399"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                    className="opacity-60"
                  />
                )}
              </svg>
            </div>

            {/* X-Axis Date Extremes */}
            <div className="flex items-center justify-between pt-2 px-1 text-[10px] font-mono text-zinc-500">
              <span>{firstInFiltered ? firstInFiltered.date : ''}</span>
              <span className="text-zinc-600">
                {filteredEntries.length} logs · {periodDays} days
              </span>
              <span>{latestInFiltered ? latestInFiltered.date : ''}</span>
            </div>
          </div>
        )}
      </div>

      {/* RECENT ENTRIES DRAWER TOGGLE */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setIsHistoryOpen(!isHistoryOpen)}
          className="w-full flex items-center justify-between p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white hover:border-zinc-700 transition"
        >
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Weigh-in History Log ({entries.length} entries)</span>
          </div>
          {isHistoryOpen ? (
            <ChevronUp className="w-4 h-4 text-zinc-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-500" />
          )}
        </button>

        {/* Collapsible History Drawer */}
        {isHistoryOpen && (
          <div className="mt-2.5 p-3 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-2 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-850 text-[11px] text-zinc-400 font-semibold">
              <span>Date</span>
              <span>Weight & 7d MA</span>
              <span>Actions</span>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 divide-y divide-zinc-900">
              {normalizedEntries
                .slice()
                .reverse()
                .map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between pt-1.5 pb-1 text-xs font-mono"
                  >
                    <div>
                      <div className="font-bold text-zinc-200">{entry.date}</div>
                      {entry.notes && (
                        <div className="text-[10px] text-zinc-500 italic max-w-[170px] truncate">
                          {entry.notes}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-white">
                        {entry.displayWeight} <span className="text-emerald-400 text-[10px]">{unit}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenLogModal(entry.date)}
                        className="px-2 py-1 rounded bg-zinc-850 hover:bg-zinc-800 text-[10px] text-zinc-300 transition"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id, entry.date)}
                        className="p-1 rounded hover:bg-zinc-800 text-zinc-500 hover:text-rose-400 transition"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* QUICK LOG MODAL */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm rounded-3xl ios-glass p-5 animate-in zoom-in-95 duration-150 space-y-4">
            <div className="ios-sheet-grabber" />
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Log Body Weight</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="space-y-4">
              {/* Date Input */}
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Weigh-in Date
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              {/* Weight Input with Stepper Buttons */}
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Weight ({unit})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepFormWeight(-0.5)}
                    className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold text-xs transition"
                  >
                    -0.5
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepFormWeight(-0.1)}
                    className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold text-xs transition"
                  >
                    -0.1
                  </button>

                  <div className="relative flex-1">
                    <input
                      type="number"
                      step="0.1"
                      min="10"
                      max="999"
                      placeholder="0.0"
                      value={formWeight}
                      onChange={(e) => setFormWeight(e.target.value)}
                      className="w-full text-center py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xl font-mono font-black text-white focus:outline-none focus:border-emerald-500 tabular-nums"
                      required
                      autoFocus
                    />
                    <span className="absolute right-3 top-3 text-xs font-bold text-emerald-400 uppercase">
                      {unit}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStepFormWeight(0.1)}
                    className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold text-xs transition"
                  >
                    +0.1
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepFormWeight(0.5)}
                    className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold text-xs transition"
                  >
                    +0.5
                  </button>
                </div>
              </div>

              {/* Optional Notes */}
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fasted morning, post refeed, hydrated..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {logErrorMessage && (
                <div className="p-2 rounded-xl bg-[#FF453A]/15 border border-[#FF453A]/35 text-[#FF453A] text-xs font-semibold">
                  {logErrorMessage}
                </div>
              )}

              {logStatusMessage && (
                <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#30D158]/15 border border-[#30D158]/35 text-[#30D158] text-xs font-semibold">
                  <Check className="w-3.5 h-3.5 text-[#30D158]" />
                  <span>{logStatusMessage}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-xs font-bold text-white shadow-md transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Weigh-In</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
