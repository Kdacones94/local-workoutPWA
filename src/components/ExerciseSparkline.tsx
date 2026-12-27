import React from 'react';
import { ExerciseSessionPoint } from '../lib/calculations';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface ExerciseSparklineProps {
  history: ExerciseSessionPoint[];
  unit: 'lbs' | 'kg';
  width?: number;
  height?: number;
}

export const ExerciseSparkline: React.FC<ExerciseSparklineProps> = ({
  history,
  unit,
  width = 68,
  height = 24,
}) => {
  if (!history || history.length === 0) {
    return (
      <div className="flex items-center justify-end text-[11px] text-zinc-600 font-mono select-none" title="No past session history">
        <span>—</span>
      </div>
    );
  }

  const latest = history[history.length - 1];

  if (history.length === 1) {
    return (
      <div
        className="flex items-center gap-1.5 justify-end"
        title={`1 session logged: ${latest.maxWeight} ${unit} × ${latest.maxReps} reps (${new Date(latest.date).toLocaleDateString()})`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        <span className="text-xs font-mono font-semibold text-zinc-300 tabular-nums">
          {latest.maxWeight > 0 ? `${latest.maxWeight} ${unit}` : `${latest.maxReps} reps`}
        </span>
      </div>
    );
  }

  // 2 to 5 points
  const values = history.map((p) => (p.maxWeight > 0 ? p.maxWeight : p.maxReps));
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal;

  const padX = 4;
  const padY = 4;
  const drawW = width - padX * 2;
  const drawH = height - padY * 2;

  const points = values.map((val, idx) => {
    const x = padX + (idx / (values.length - 1)) * drawW;
    const y = range === 0 ? padY + drawH / 2 : padY + (1 - (val - minVal) / range) * drawH;
    return { x, y, val };
  });

  const pathD = points.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x.toFixed(1)},${pt.y.toFixed(1)}` : `${acc} L ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)},${height} L ${points[0].x.toFixed(1)},${height} Z`;

  // Determine trend direction
  const firstVal = values[0];
  const lastVal = values[values.length - 1];
  const delta = lastVal - firstVal;

  let strokeColor = '#a1a1aa'; // steady neutral
  let fillColor = 'rgba(161, 161, 170, 0.12)';
  let dotColor = '#10b981';
  let TrendIcon = Minus;

  if (delta > 0) {
    strokeColor = '#34d399'; // emerald
    fillColor = 'rgba(52, 211, 153, 0.18)';
    dotColor = '#10b981';
    TrendIcon = TrendingUp;
  } else if (delta < 0) {
    strokeColor = '#f87171'; // rose
    fillColor = 'rgba(248, 113, 113, 0.15)';
    dotColor = '#ef4444';
    TrendIcon = TrendingDown;
  }

  const tooltipText = `Last ${history.length} sessions (oldest → newest):\n` +
    history
      .map(
        (h, i) =>
          `#${i + 1}: ${h.maxWeight > 0 ? `${h.maxWeight} ${unit}` : ''} × ${h.maxReps} reps (e1RM: ${h.estimated1RM} ${unit}) - ${new Date(h.date).toLocaleDateString()}`
      )
      .join('\n');

  return (
    <div
      className="flex items-center gap-2 shrink-0 cursor-pointer"
      title={tooltipText}
    >
      {/* Mini SVG Sparkline */}
      <div className="relative">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="overflow-visible"
        >
          <defs>
            <linearGradient id={`sparkGrad-${values.join('-')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.3" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Shaded Area */}
          <path d={areaD} fill={`url(#sparkGrad-${values.join('-')})`} />

          {/* Stroke Line */}
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Terminal Dot on latest point */}
          <circle
            cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="2.5"
            fill={dotColor}
            stroke="#09090b"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* Latest Performance Summary */}
      <div className="flex flex-col items-end text-right min-w-[54px]">
        <div className="flex items-center gap-0.5 text-xs font-mono font-bold text-zinc-100 tabular-nums">
          <span>{latest.maxWeight > 0 ? latest.maxWeight : latest.maxReps}</span>
          <span className="text-[10px] text-zinc-400 font-sans">{latest.maxWeight > 0 ? unit : 'r'}</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-mono text-zinc-500 tabular-nums leading-none">
          <TrendIcon className="w-2.5 h-2.5" style={{ color: strokeColor }} />
          <span>
            {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '0'}
          </span>
        </div>
      </div>
    </div>
  );
};
