import React, { useState } from 'react';
import {
  HelpCircle,
  X,
  TrendingUp,
  Activity,
  Dumbbell,
  Database,
  ShieldAlert,
  Timer,
  Flame,
} from 'lucide-react';

export type HelpSectionId = 'math' | 'terms' | 'features' | 'data';

interface HelpGuideModalProps {
  isOpen: boolean;
  initialSection?: HelpSectionId;
  onClose: () => void;
}

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  isOpen,
  initialSection = 'math',
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<HelpSectionId>(initialSection);

  React.useEffect(() => {
    if (isOpen) {
      setActiveSection(initialSection);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const tabs: { id: HelpSectionId; label: string; icon: React.ReactNode }[] = [
    { id: 'math', label: 'Gainz Cliff & Math', icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: 'terms', label: 'Lifting Terms', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'features', label: 'App Features', icon: <Dumbbell className="w-3.5 h-3.5" /> },
    { id: 'data', label: 'SQLite & Pipeline', icon: <Database className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl h-[88vh] max-h-[780px] flex flex-col rounded-[30px] ios-glass overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="pt-2.5 sm:hidden">
          <div className="ios-sheet-grabber" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] ios-glass-bar">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#10b981]/15 border border-[#10b981]/30 text-[#34d399] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                IronGrindr Guide, Math &amp; Terms
              </h3>
              <p className="text-[11px] text-zinc-400">
                For people who use the gym to work out — zero location in feet!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition"
            aria-label="Close help guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 py-2.5 border-b border-white/[0.07] bg-black/35 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                activeSection === tab.id
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.07]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-zinc-300 leading-relaxed">
          {activeSection === 'math' && (
            <>
              <div className="p-4 rounded-2xl bg-black/50 border border-[#FF453A]/30 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Flame className="w-4 h-4 text-[#FF453A]" />
                  <span>What is &ldquo;The Gainz Cliff&rdquo;?</span>
                </div>
                <p>
                  Everyone&apos;s body follows a diminishing-returns adaptation distribution: when you repeat the exact
                  same exercise, rep target, and stimulation week after week, your muscles rapidly accommodate to that
                  stress. Early weeks deliver steep strength progress, and then gains start to taper off fast.
                </p>
                <p>
                  <strong className="text-[#34d399]">The Gainz Cliff</strong> calculates the exact week where you start to{' '}
                  <strong className="text-white">plateau the most</strong> — mathematically defined as the inflection
                  point where your weekly 1RM gain velocity slows by <strong className="text-white">75%</strong>{' '}
                  relative to your initial progression slope.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-2.5">
                <h4 className="text-sm font-bold text-white">The Projection Equations</h4>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-[#34d399] space-y-1.5">
                  <div>1RM(t) = Current + (M∞ − Current) × (1 − e^(−k·t))</div>
                  <div>Weekly Velocity v(t) = k · (M∞ − Current) · e^(−k·t)</div>
                  <div>Gainz Cliff Week = ln(4) / k ≈ 1.3863 / k</div>
                </div>
                <ul className="space-y-1.5 text-zinc-300 list-disc pl-4">
                  <li>
                    <strong className="text-white">M∞ (Horizontal Asymptote):</strong> The theoretical strength ceiling
                    your current unchanged stimulus asymptotically approaches if you never switch variations or overload.
                  </li>
                  <li>
                    <strong className="text-white">k (Habituation Decay Rate):</strong> Derived from your logged session
                    gain slope and weekly training frequency (`2×` to `4×` per week). Higher static frequency accelerates
                    adaptation unless you vary the stimulus.
                  </li>
                  <li>
                    <strong className="text-white">Why ln(4) / k?</strong> Solving{' '}
                    <code className="text-[#34d399]">e^(−k·t) = 0.25</code> finds the precise week when marginal weekly
                    strength gains drop to 25% of starting velocity (75% deceleration).
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-emerald-500/25 space-y-2">
                <h4 className="text-sm font-bold text-[#34d399]">
                  How to Beat the Gainz Cliff (Push/Pull 6–8 Week Blocks)
                </h4>
                <p>
                  The green dashed <strong className="text-[#6ee7b7]">6–8w Variation Curve</strong> models introducing a
                  fresh biomechanical variation (e.g., Flat Barbell Bench → Incline Dumbbell Press) plus{' '}
                  <strong className="text-white">+5 lbs / +2.5 kg</strong> overload right before hitting the Gainz Cliff.
                  Low-rep heavy sets (<strong className="text-white">4×5 @ ~85% 1RM</strong>) match high-rep tonnage in{' '}
                  <strong className="text-white">30–40% fewer total reps</strong>, minimizing systemic exhaustion.
                </p>
              </div>
            </>
          )}

          {activeSection === 'terms' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-2">
                <h4 className="text-sm font-bold text-white">Estimated 1RM (One-Rep Max)</h4>
                <p>Estimates the heaviest single repetition you can lift based on submaximal reps completed cleanly.</p>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono text-[11px] text-[#34d399] space-y-1">
                  <div>Epley: 1RM = Weight × (1 + Reps / 30)</div>
                  <div>Brzycki: 1RM = Weight × (36 / (37 − Reps))</div>
                </div>
                <p className="text-[11px] text-zinc-400">
                  Live set badges and trend charts use Brzycki (accurate for 1–10 heavy reps); the 1RM Calculator offers
                  Epley, Brzycki, or their balanced average.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-2">
                <h4 className="text-sm font-bold text-white">RPE &amp; RIR (Autoregulation)</h4>
                <p>
                  <strong className="text-white">Rate of Perceived Exertion (6.0–10.0)</strong> measures set difficulty
                  via <strong className="text-white">RIR (Reps in Reserve)</strong>:
                </p>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="p-2 rounded-xl bg-rose-950/30 border border-rose-800/40 text-rose-300">
                    @10 · 0 reps left (Max)
                  </div>
                  <div className="p-2 rounded-xl bg-amber-950/30 border border-amber-800/40 text-amber-300">
                    @9 · 1 rep left in tank
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-emerald-300">
                    @8 · 2 reps left (Sweet spot)
                  </div>
                  <div className="p-2 rounded-xl bg-teal-950/30 border border-teal-800/40 text-teal-300">
                    @7 · 3 reps left (Fast speed)
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1.5">
                <h4 className="text-sm font-bold text-white">Working Volume vs. Warm-up Volume</h4>
                <p>
                  Sets marked <strong className="text-amber-400">[W] Warm-up</strong> are saved in your workout log and
                  SQLite database, but automatically excluded from working tonnage totals and muscle volume heatmaps so
                  progress comparisons stay honest.
                </p>
              </div>
            </div>
          )}

          {activeSection === 'features' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Timer className="w-4 h-4 text-[#34d399]" />
                  <span>Superset Blocks &amp; Dedicated Rest Timer</span>
                </div>
                <p>
                  Tap <strong className="text-white">Create Superset</strong> (or the exercise menu) to link 2+ exercises
                  into Superset A/B/C blocks. Each block has its own configurable countdown timer and two trigger modes:{' '}
                  <strong className="text-[#34d399]">End of Round</strong> (starts after finishing all exercises in the
                  circuit) or <strong className="text-[#34d399]">Every Set</strong>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1.5">
                <h4 className="text-sm font-bold text-white">Progressive Overload &amp; Set Cues</h4>
                <p>
                  Inside every exercise card, <strong className="text-white">Copy Last</strong> fills your previous
                  weights/reps while <strong className="text-[#34d399]">+Overload</strong> bumps weight (+5 lbs / +2.5
                  kg when hitting 8+ reps) or adds +1 rep automatically. Tap the note icon beside any set to attach form
                  cues like &ldquo;2s pause&rdquo;.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1.5">
                <h4 className="text-sm font-bold text-white">Custom Barbell Plates &amp; Quick Notes</h4>
                <p>
                  Configure your gym&apos;s exact barbell weight, available plate denominations (including 55 lb or
                  microplates), and 1-tap milestone weights in the <strong className="text-white">Database</strong> tab.
                  Access <strong className="text-[#FF9F0A]">Notes</strong> from the top bar anytime for pinned form cues.
                </p>
              </div>
            </div>
          )}

          {activeSection === 'data' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1.5">
                <h4 className="text-sm font-bold text-white">
                  100% Local-First &amp; Open Source Architecture
                </h4>
                <p>
                  IronGrindr stores workouts privately inside your browser using{' '}
                  <strong className="text-white">IndexedDB v2</strong> paired with an embedded{' '}
                  <strong className="text-[#34d399]">WebAssembly SQLite 3 (sql.js)</strong> database persisted in OPFS /
                  IndexedDB. No cloud account, geolocation, or remote tracking is required.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1.5">
                <h4 className="text-sm font-bold text-white">
                  Downloadable .sqlite, Encrypted Vault &amp; Pipeline (.zip)
                </h4>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong className="text-white">Download .sqlite:</strong> Exports a standard SQLite 3 file you can
                    open in DB Browser for SQLite or Python <code className="text-[#34d399]">sqlite3</code>.
                  </li>
                  <li>
                    <strong className="text-white">AES-256-GCM Encrypted Vault (.strongvault.json):</strong> Locks
                    snapshots with PBKDF2-derived keys in your browser before saving to disk.
                  </li>
                  <li>
                    <strong className="text-white">Pipeline Package (.zip):</strong> Bundles flat CSV (`_Workouts.csv`),
                    normalized JSON schema (`_Schema.json`), weekly rollup KPIs (`_Summary.json`), and{' '}
                    <code className="text-[#34d399]">PIPELINE_README.md</code> for Pandas/DuckDB/BI workflows.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Persistent Non-Medical Personal App Notice */}
          <div className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/25 flex items-start gap-2.5 text-[11px] text-zinc-300">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-amber-300">Personal App &amp; Non-Medical Disclaimer:</strong>{' '}
              IronGrindr is a local-first &amp; open-source personal workout tracker built for personal gym logging. The
              author is not a medical professional, physical therapist, or certified strength coach. Nothing in this
              app constitutes medical, health, or injury-rehabilitation advice.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-black/45 flex items-center justify-between">
          <span className="text-[11px] text-zinc-500">
            Tip: Tap any <strong className="text-zinc-300">?</strong> icon in the app for quick help
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl ios-btn-primary text-xs font-bold transition active:scale-95"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
