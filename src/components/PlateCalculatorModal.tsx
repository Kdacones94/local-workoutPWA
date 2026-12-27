import React, { useState } from 'react';
import { X, Dumbbell, Minus, Plus, BookmarkPlus } from 'lucide-react';
import { calculatePlates } from '../lib/calculations';

interface PlateCalculatorModalProps {
  initialWeight?: number;
  unit: 'lbs' | 'kg';
  availablePlates?: number[];
  customBarWeight?: number;
  commonTargetWeights?: number[];
  onSaveTargetWeight?: (weight: number) => void;
  onClose: () => void;
  onApplyWeight?: (weight: number) => void;
}

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  initialWeight = 135,
  unit,
  availablePlates,
  customBarWeight,
  commonTargetWeights,
  onSaveTargetWeight,
  onClose,
  onApplyWeight,
}) => {
  const defaultBar = customBarWeight ?? (unit === 'lbs' ? 45 : 20);
  const [targetWeight, setTargetWeight] = useState<number>(initialWeight > 0 ? initialWeight : (unit === 'lbs' ? 135 : 60));
  const [barWeight, setBarWeight] = useState<number>(defaultBar);

  const calculation = calculatePlates(targetWeight, unit, barWeight, availablePlates);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-3xl ios-glass p-6 animate-in fade-in zoom-in-95 duration-150">
        <div className="ios-sheet-grabber" />
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-5 h-5 text-[#10b981]" />
            <h3 className="text-lg font-bold text-white">Plate Calculator</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Weight Controls */}
        <div className="mt-5 space-y-4">
          <div className="flex items-center justify-between bg-zinc-950 p-4 rounded-xl border border-zinc-800/80">
            <button
              onClick={() => handleStep(unit === 'lbs' ? -5 : -2.5)}
              className="p-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
            >
              <Minus className="w-5 h-5" />
            </button>

            <div className="text-center">
              <span className="text-3xl font-extrabold text-white font-mono tracking-tight tabular-nums">
                {targetWeight}
              </span>
              <span className="text-sm font-semibold text-emerald-400 ml-1.5">{unit}</span>
              <div className="text-xs text-zinc-400 mt-0.5">
                Each side: <strong className="text-zinc-200">{calculation.weightPerSide} {unit}</strong>
              </div>
            </div>

            <button
              onClick={() => handleStep(unit === 'lbs' ? 5 : 2.5)}
              className="p-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Common Target Weights Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="font-semibold text-zinc-300">Common Target Weights:</span>
              {onSaveTargetWeight && !presets.includes(targetWeight) && (
                <button
                  type="button"
                  onClick={() => onSaveTargetWeight(targetWeight)}
                  className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 transition"
                  title={`Save ${targetWeight} ${unit} as common target weight`}
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save {targetWeight} {unit}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetWeight(preset)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors tabular-nums active:scale-95 ${
                    targetWeight === preset
                      ? 'bg-emerald-600 text-white shadow-sm font-bold'
                      : 'bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700 hover:text-white'
                  }`}
                >
                  {preset} {unit}
                </button>
              ))}
            </div>
          </div>

          {/* Bar Weight Selector */}
          <div className="flex items-center justify-between text-xs text-zinc-400 pt-2 border-t border-zinc-800">
            <span>Barbell Weight:</span>
            <div className="flex items-center gap-1.5">
              {[unit === 'lbs' ? 45 : 20, unit === 'lbs' ? 35 : 15].map((b) => (
                <button
                  key={b}
                  onClick={() => setBarWeight(b)}
                  className={`px-2 py-0.5 rounded text-xs font-medium transition ${
                    barWeight === b ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {b} {unit}
                </button>
              ))}
            </div>
          </div>

          {/* Visual Barbell Loading */}
          <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 text-center">
            <div className="text-xs font-medium text-zinc-400 mb-3">Loaded Sleeve (One Side)</div>

            <div className="flex items-center justify-center min-h-[90px] gap-1 px-4 py-2 bg-zinc-900/60 rounded-lg overflow-x-auto">
              {/* Sleeve Collar */}
              <div className="w-4 h-16 bg-zinc-400 rounded-sm shrink-0 border border-zinc-500" title="Collar" />

              {/* Plates */}
              {calculation.platesEachSide.length === 0 ? (
                <span className="text-xs text-zinc-500 italic py-4">Bar only ({barWeight} {unit})</span>
              ) : (
                calculation.platesEachSide.map((group, gIdx) =>
                  Array.from({ length: group.countEachSide }).map((_, pIdx) => {
                    const heightPercent = Math.max(35, Math.min(100, (group.plateWeight / (unit === 'lbs' ? 45 : 25)) * 100));
                    return (
                      <div
                        key={`${gIdx}_${pIdx}`}
                        className="flex flex-col items-center justify-center shrink-0 rounded shadow-md border border-black/40 text-[10px] font-bold font-mono text-zinc-950"
                        style={{
                          backgroundColor: group.color,
                          width: group.plateWeight >= 25 ? '20px' : '14px',
                          height: `${heightPercent}%`,
                          minHeight: '28px',
                          color: group.color === '#ffffff' ? '#09090b' : '#ffffff',
                        }}
                        title={`${group.plateWeight} ${unit}`}
                      >
                        <span className="rotate-90 select-none text-[9px]">
                          {group.plateWeight}
                        </span>
                      </div>
                    );
                  })
                )
              )}

              {/* Bar tip */}
              <div className="w-8 h-3 bg-zinc-600 rounded-r shrink-0 border-t border-b border-r border-zinc-500" />
            </div>

            {/* Plate Breakdown Summary */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
              {calculation.platesEachSide.map((p) => (
                <span
                  key={p.plateWeight}
                  className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-200 border border-zinc-700/60"
                >
                  <strong className="text-emerald-400">{p.countEachSide}×</strong> {p.plateWeight} {unit}
                </span>
              ))}
              {calculation.remainder > 0 && (
                <span className="text-amber-400 text-xs">
                  (Remainder: {calculation.remainder} {unit})
                </span>
              )}
            </div>

            {availablePlates && availablePlates.length > 0 && (
              <div className="mt-2.5 pt-2 border-t border-zinc-850 text-[11px] text-zinc-500 flex items-center justify-center gap-1">
                <span>Denominations:</span>
                <span className="text-zinc-400 font-mono font-medium">
                  {availablePlates.join(', ')} {unit}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white rounded-xl transition"
          >
            Cancel
          </button>
          {onApplyWeight && (
            <button
              onClick={() => {
                onApplyWeight(targetWeight);
                onClose();
              }}
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition"
            >
              Apply Weight
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
