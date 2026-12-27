import React, { useState } from 'react';
import { Dumbbell, Plus, Minus, X, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { calculatePlates } from '../lib/calculations';

interface QuickPlateCalculatorBarProps {
  unit: 'lbs' | 'kg';
  initialWeight?: number;
  availablePlates?: number[];
  customBarWeight?: number;
  commonTargetWeights?: number[];
  onApplyWeight?: (weight: number) => void;
  onClose?: () => void;
  isInline?: boolean;
}

export const QuickPlateCalculatorBar: React.FC<QuickPlateCalculatorBarProps> = ({
  unit,
  initialWeight = 135,
  availablePlates,
  customBarWeight,
  commonTargetWeights,
  onApplyWeight,
  onClose,
  isInline = true,
}) => {
  const barWeight = customBarWeight ?? (unit === 'lbs' ? 45 : 20);
  const [targetWeight, setTargetWeight] = useState<number>(
    initialWeight > 0 ? initialWeight : unit === 'lbs' ? 135 : 60
  );
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  const calc = calculatePlates(targetWeight, unit, barWeight, availablePlates);

  const presets =
    commonTargetWeights && commonTargetWeights.length > 0
      ? commonTargetWeights
      : unit === 'lbs'
      ? [95, 135, 185, 225, 275, 315, 365, 405]
      : [40, 60, 80, 100, 120, 140, 160, 180];

  const handleStep = (delta: number) => {
    setTargetWeight((prev) => Math.max(barWeight, prev + delta));
  };

  return (
    <div className="rounded-3xl bg-zinc-900 border border-emerald-500/30 p-4 shadow-xl space-y-3">
      {/* Bar Header */}
      <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Dumbbell className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Quick Plate Calculator
            </h4>
            <div className="text-[10px] text-zinc-400">
              Standard {barWeight} {unit} bar · Each side: <strong className="text-emerald-400">{calc.weightPerSide} {unit}</strong>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded-lg text-zinc-400 hover:text-white transition"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-zinc-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-3">
          {/* Controls & Target Weight Input */}
          <div className="flex items-center justify-between bg-zinc-950 p-2.5 rounded-2xl border border-zinc-800">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStep(unit === 'lbs' ? -10 : -5)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition text-xs font-bold"
              >
                -{unit === 'lbs' ? 10 : 5}
              </button>
              <button
                type="button"
                onClick={() => handleStep(unit === 'lbs' ? -5 : -2.5)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>

            {/* Input display */}
            <div className="flex items-baseline gap-1">
              <input
                type="number"
                step={unit === 'lbs' ? 5 : 2.5}
                min={barWeight}
                value={targetWeight}
                onChange={(e) => setTargetWeight(parseFloat(e.target.value) || barWeight)}
                className="w-20 text-center font-mono font-black text-2xl text-white bg-transparent focus:outline-none focus:text-emerald-400 tabular-nums"
              />
              <span className="text-xs font-bold text-emerald-400">{unit}</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStep(unit === 'lbs' ? 5 : 2.5)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(unit === 'lbs' ? 10 : 5)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition text-xs font-bold"
              >
                +{unit === 'lbs' ? 10 : 5}
              </button>
            </div>
          </div>

          {/* Preset Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTargetWeight(preset)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg font-mono tabular-nums whitespace-nowrap transition ${
                  targetWeight === preset
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          {/* Visual Barbell Loading Strip */}
          <div className="p-3 bg-zinc-950 rounded-2xl border border-zinc-800 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
              Plates Needed Per Side
            </div>

            {calc.platesEachSide.length === 0 ? (
              <div className="text-xs text-zinc-500 italic py-2">
                Empty barbell ({barWeight} {unit})
              </div>
            ) : (
              <div className="space-y-2">
                {/* Visual Plates Row */}
                <div className="flex items-center justify-center gap-1 min-h-[50px] bg-zinc-900/60 rounded-xl px-3 py-1.5 overflow-x-auto">
                  <div className="w-3 h-12 bg-zinc-400 rounded-sm shrink-0 border border-zinc-500" title="Collar" />
                  {calc.platesEachSide.map((grp, gIdx) =>
                    Array.from({ length: grp.countEachSide }).map((_, pIdx) => {
                      const heightPercent = Math.max(40, Math.min(100, (grp.plateWeight / (unit === 'lbs' ? 45 : 25)) * 100));
                      return (
                        <div
                          key={`${gIdx}_${pIdx}`}
                          className="flex items-center justify-center shrink-0 rounded shadow border border-black/40 text-[9px] font-bold font-mono"
                          style={{
                            backgroundColor: grp.color,
                            width: grp.plateWeight >= 25 ? '16px' : '12px',
                            height: `${heightPercent}%`,
                            minHeight: '26px',
                            color: grp.color === '#ffffff' ? '#09090b' : '#ffffff',
                          }}
                          title={`${grp.plateWeight} ${unit}`}
                        >
                          <span className="rotate-90 select-none text-[8px]">{grp.plateWeight}</span>
                        </div>
                      );
                    })
                  )}
                  <div className="w-6 h-2.5 bg-zinc-600 rounded-r shrink-0 border-t border-b border-r border-zinc-500" />
                </div>

                {/* Plate Count Badges */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  {calc.platesEachSide.map((p) => (
                    <span
                      key={p.plateWeight}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-200"
                    >
                      <strong className="text-emerald-400">{p.countEachSide}×</strong> {p.plateWeight} {unit}
                    </span>
                  ))}
                  {calc.remainder > 0 && (
                    <span className="text-amber-400 text-xs font-mono">
                      (Remainder: {calc.remainder} {unit})
                    </span>
                  )}
                </div>
                {availablePlates && availablePlates.length > 0 && (
                  <div className="text-[10px] text-zinc-500 pt-1 font-mono">
                    Plates: {availablePlates.join(', ')} {unit}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action button if apply callback is available */}
          {onApplyWeight && (
            <button
              type="button"
              onClick={() => onApplyWeight(targetWeight)}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition active:scale-95"
            >
              Apply {targetWeight} {unit} to Active Set
            </button>
          )}
        </div>
      )}
    </div>
  );
};
