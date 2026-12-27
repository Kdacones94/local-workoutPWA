import React, { useState } from 'react';
import { Activity, Flame, ShieldAlert, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { MuscleHeatmapItem } from '../lib/calculations';

interface MuscleHeatmapProps {
  heatmapData: Record<string, MuscleHeatmapItem>;
  unit: 'lbs' | 'kg';
}

export const MuscleHeatmap: React.FC<MuscleHeatmapProps> = ({ heatmapData, unit }) => {
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'intensity' | 'name' | 'recent'>('intensity');

  const items = Object.values(heatmapData);

  const sortedItems = [...items].sort((a, b) => {
    if (sortBy === 'intensity') return b.intensityPercent - a.intensityPercent;
    if (sortBy === 'name') return a.muscle.localeCompare(b.muscle);
    if (sortBy === 'recent') {
      const aDays = a.lastTrainedDaysAgo ?? 999;
      const bDays = b.lastTrainedDaysAgo ?? 999;
      return aDays - bDays;
    }
    return 0;
  });

  const activeItem = selectedMuscle ? heatmapData[selectedMuscle] : sortedItems[0];

  return (
    <div className="rounded-3xl bg-zinc-900 border border-zinc-800 p-5 shadow-lg space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">30-Day Muscle Activity Heatmap</h3>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Frequency and volume intensity across muscle groups over the past 30 days
          </p>
        </div>

        {/* Sort Controls */}
        <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-[11px] self-start sm:self-auto">
          <button
            onClick={() => setSortBy('intensity')}
            className={`px-2.5 py-1 rounded-lg font-medium transition ${
              sortBy === 'intensity' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Intensity
          </button>
          <button
            onClick={() => setSortBy('recent')}
            className={`px-2.5 py-1 rounded-lg font-medium transition ${
              sortBy === 'recent' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Recency
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 px-1">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
          Optimal (30+ sets)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          High (18-29 sets)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-700" />
          Moderate (9-17 sets)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          Light (1-8 sets)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-zinc-600" />
          Resting (0 sets)
        </span>
      </div>

      {/* Interactive Anatomical Body Map & Selected Focus Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80">
        {/* Anatomical Silhouette Visualizer */}
        <div className="md:col-span-5 flex flex-col items-center justify-center p-2 relative">
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
            Interactive Muscle Map (Tap to inspect)
          </div>

          <div className="relative w-48 h-56 flex items-center justify-center">
            {/* SVG Anatomical Human Body Silhouette with dynamic color-glowing muscle zones */}
            <svg viewBox="0 0 200 240" className="w-full h-full filter drop-shadow">
              {/* Head / Neck */}
              <circle cx="100" cy="22" r="14" fill="#27272a" />
              <rect x="95" y="36" width="10" height="8" rx="2" fill="#27272a" />

              {/* Shoulders Left & Right */}
              <path
                d="M74 44 C66 45, 58 54, 60 64 C62 70, 72 70, 75 62 Z"
                fill={heatmapData['Shoulders']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Shoulders')}
              />
              <path
                d="M126 44 C134 45, 142 54, 140 64 C138 70, 128 70, 125 62 Z"
                fill={heatmapData['Shoulders']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Shoulders')}
              />

              {/* Chest */}
              <path
                d="M78 48 Q100 50 122 48 L120 74 Q100 80 80 74 Z"
                fill={heatmapData['Chest']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Chest')}
              />

              {/* Core / Abs */}
              <path
                d="M82 78 Q100 82 118 78 L116 112 Q100 114 84 112 Z"
                fill={heatmapData['Core / Abs']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Core / Abs')}
              />

              {/* Arms - Biceps (Upper inner) */}
              <path
                d="M58 66 C53 76, 53 92, 57 100 C61 100, 65 88, 65 74 Z"
                fill={heatmapData['Biceps']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Biceps')}
              />
              <path
                d="M142 66 C147 76, 147 92, 143 100 C139 100, 135 88, 135 74 Z"
                fill={heatmapData['Biceps']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Biceps')}
              />

              {/* Forearms */}
              <path d="M56 102 C50 116, 48 132, 51 140 C55 140, 60 126, 61 112 Z" fill="#27272a" />
              <path d="M144 102 C150 116, 152 132, 149 140 C145 140, 140 126, 139 112 Z" fill="#27272a" />

              {/* Hips / Glutes */}
              <path d="M82 114 Q100 116 118 114 L123 132 Q100 134 77 132 Z" fill="#27272a" />

              {/* Quads (Upper Legs) */}
              <path
                d="M77 134 C72 152, 70 170, 75 186 C82 186, 92 168, 94 140 Z"
                fill={heatmapData['Quads']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Quads')}
              />
              <path
                d="M123 134 C128 152, 130 170, 125 186 C118 186, 108 168, 106 140 Z"
                fill={heatmapData['Quads']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Quads')}
              />

              {/* Calves (Lower Legs) */}
              <path
                d="M75 190 C70 204, 71 220, 77 232 C82 232, 86 218, 85 194 Z"
                fill={heatmapData['Calves']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Calves')}
              />
              <path
                d="M125 190 C130 204, 129 220, 123 232 C118 232, 114 218, 115 194 Z"
                fill={heatmapData['Calves']?.color || '#27272a'}
                className="cursor-pointer transition-all hover:opacity-80"
                onClick={() => setSelectedMuscle('Calves')}
              />
            </svg>
          </div>
        </div>

        {/* Selected Muscle Focus Card */}
        {activeItem && (
          <div className="md:col-span-7 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Focused Muscle Group
                </span>
                <h4 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>{activeItem.muscle}</span>
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: `${activeItem.color}25`,
                      color: activeItem.color,
                      border: `1px solid ${activeItem.color}60`,
                    }}
                  >
                    {activeItem.status}
                  </span>
                </h4>
              </div>

              <div className="text-right">
                <span className="text-2xl font-black font-mono text-white tabular-nums">
                  {activeItem.setsLast30Days}
                </span>
                <span className="text-xs text-zinc-400 ml-1">sets (30d)</span>
              </div>
            </div>

            {/* Metric Bars */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Training Volume</span>
                <span className="font-mono font-bold text-zinc-200">
                  {activeItem.volumeLast30Days.toLocaleString()} {unit}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-zinc-950 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${activeItem.intensityPercent}%`,
                    backgroundColor: activeItem.color,
                  }}
                />
              </div>
            </div>

            {/* Recency status */}
            <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                {activeItem.lastTrainedDaysAgo === null
                  ? 'Not trained in the past 30 days'
                  : activeItem.lastTrainedDaysAgo === 0
                  ? 'Trained today'
                  : activeItem.lastTrainedDaysAgo === 1
                  ? 'Trained yesterday'
                  : `Trained ${activeItem.lastTrainedDaysAgo} days ago`}
              </span>
              <span className="text-emerald-400 font-semibold">{activeItem.category}</span>
            </div>
          </div>
        )}
      </div>

      {/* Grid of All Muscle Groups */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
        {sortedItems.map((item) => (
          <button
            key={item.muscle}
            onClick={() => setSelectedMuscle(item.muscle)}
            className={`p-3 rounded-2xl text-left border transition active:scale-[0.98] ${
              (selectedMuscle || sortedItems[0]?.muscle) === item.muscle
                ? 'bg-zinc-800/90 border-emerald-500 shadow-md'
                : 'bg-zinc-950/70 border-zinc-800/80 hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white truncate">{item.muscle}</span>
              <span
                className="w-2 h-2 rounded-full shrink-0 ml-1"
                style={{ backgroundColor: item.color }}
              />
            </div>
            <div className="mt-2 flex items-baseline justify-between font-mono">
              <span className="text-sm font-extrabold text-white tabular-nums">
                {item.setsLast30Days} <span className="text-[10px] font-normal text-zinc-400 font-sans">sets</span>
              </span>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {item.volumeLast30Days >= 1000
                  ? `${(item.volumeLast30Days / 1000).toFixed(1)}k`
                  : item.volumeLast30Days}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
