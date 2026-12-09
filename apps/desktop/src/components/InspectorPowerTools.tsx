import React, { useEffect, useMemo, useState } from 'react';
import {
  Atom,
  Bell,
  Calculator,
  Copy,
  Headphones,
  Plus,
  Sigma,
  Sparkles,
  Volume2,
  Wind,
} from 'lucide-react';
import {
  AMBIENT_PRESETS,
  POMODORO_PRESETS,
  ambientAudio,
  type AmbientMode,
} from '../lib/ambientAudio';
import {
  computeMolarMass,
  formatIsotopeLatex,
  searchElements,
} from '../lib/periodicTable';
import { searchLatexSnippets } from '../lib/latexSnippets';
import { evaluateQuickQuery } from '../lib/quickCalc';
import { extractEquations } from '../lib/textTransforms';
import { loadQoLPrefs, saveQoLPrefs } from '../lib/editorPrefs';
import type { NoteItem as Note } from '../data/sampleVault';

interface InspectorPowerToolsProps {
  activeNote: Note | null;
  onInsert: (text: string, toast: string) => void;
  showToast: (msg: string) => void;
}

const BREATH_PHASES = [
  { label: 'Inhale', seconds: 4, scale: 1.0 },
  { label: 'Hold', seconds: 4, scale: 1.0 },
  { label: 'Exhale', seconds: 4, scale: 0.65 },
  { label: 'Hold', seconds: 4, scale: 0.65 },
];

export const InspectorPowerTools: React.FC<InspectorPowerToolsProps> = ({
  activeNote,
  onInsert,
  showToast,
}) => {
  // Ambient Soundscape & Focus state
  const [ambientMode, setAmbientMode] = useState<AmbientMode>(() => ambientAudio.getMode());
  const [ambientVol, setAmbientVol] = useState(() => ambientAudio.getVolume());
  const [soundOpen, setSoundOpen] = useState(true);

  // Breathing Pacer
  const [breathActive, setBreathActive] = useState(false);
  const [breathTick, setBreathTick] = useState(0);

  // Focus Goal & Pomodoro preset
  const [prefs, setPrefs] = useState(() => loadQoLPrefs());

  // Quick-Calc Scratchpad
  const [calcInput, setCalcInput] = useState('');
  const [calcHistory, setCalcHistory] = useState<Array<{ expr: string; result: string }>>([]);

  // Periodic Table & Molar Mass
  const [ptOpen, setPtOpen] = useState(false);
  const [ptQuery, setPtQuery] = useState('');
  const [molarFormula, setMolarFormula] = useState('H2SO4');

  // LaTeX Snippets
  const [snipOpen, setSnipOpen] = useState(false);
  const [snipQuery, setSnipQuery] = useState('');

  // Equations list
  const [eqOpen, setEqOpen] = useState(false);

  useEffect(() => {
    if (!breathActive) return;
    const id = window.setInterval(() => setBreathTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [breathActive]);

  const breathPhaseIdx = Math.floor(breathTick / 4) % 4;
  const breathSecLeft = 4 - (breathTick % 4);
  const breathPhase = BREATH_PHASES[breathPhaseIdx];

  const calcPreview = useMemo(() => evaluateQuickQuery(calcInput), [calcInput]);
  const elements = useMemo(() => searchElements(ptQuery).slice(0, 12), [ptQuery]);
  const molarResult = useMemo(() => computeMolarMass(molarFormula), [molarFormula]);
  const snippets = useMemo(() => searchLatexSnippets(snipQuery).slice(0, 10), [snipQuery]);
  const noteEquations = useMemo(
    () => (activeNote ? extractEquations(activeNote.content) : []),
    [activeNote]
  );

  const updatePref = <K extends keyof typeof prefs>(key: K, val: (typeof prefs)[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      saveQoLPrefs(next);
      return next;
    });
  };

  return (
    <div className="space-y-4 pt-3 border-t border-[var(--border-soft)]">
      {/* 1. Ambient Focus Soundscape & Breathing Pacer */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setSoundOpen((v) => !v)}
          className="w-full flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] hover:text-[var(--fg)] fw-510"
        >
          <span className="flex items-center gap-1.5">
            <Headphones className="w-3 h-3 text-[var(--accent)]" />
            Focus Soundscape &amp; Calm
          </span>
          <span className="mono">{soundOpen ? '−' : '+'}</span>
        </button>

        {soundOpen && (
          <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-2.5 text-[11px]">
            <div className="grid grid-cols-3 gap-1">
              {AMBIENT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.subtitle}
                  onClick={() => {
                    ambientAudio.setMode(p.id);
                    setAmbientMode(p.id);
                    showToast(p.id === 'off' ? 'Ambient audio off' : `Playing ${p.label}`);
                  }}
                  className={`px-1.5 py-1 rounded-[5px] border text-[10px] truncate cursor-pointer ${
                    ambientMode === p.id
                      ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                      : 'border-[var(--border-soft)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="w-3 h-3 text-[var(--muted)] shrink-0" />
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={ambientVol}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setAmbientVol(v);
                  ambientAudio.setVolume(v);
                }}
                className="flex-1 accent-[var(--accent)]"
              />
              <button
                type="button"
                title="Play singing-bowl focus chime"
                onClick={() => ambientAudio.playCompletionChime()}
                className="p-1 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <Bell className="w-3 h-3" />
              </button>
            </div>

            {/* Session Goal & Pomodoro Presets */}
            <div className="space-y-1.5 pt-1.5 border-t border-[var(--border-soft)]">
              <input
                type="text"
                value={prefs.focusGoal}
                onChange={(e) => updatePref('focusGoal', e.target.value)}
                placeholder="Session goal (e.g., Finish PSet 4 Q1–Q3)…"
                className="w-full h-7 px-2 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] text-[11px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none focus:border-[var(--accent)]"
              />
              <div className="flex items-center justify-between gap-1 flex-wrap">
                {POMODORO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      updatePref('pomodoroPresetId', p.id);
                      showToast(`Focus preset → ${p.label}`);
                    }}
                    className={`px-1.5 py-0.5 rounded-[4px] border text-[9.5px] cursor-pointer ${
                      prefs.pomodoroPresetId === p.id
                        ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--bg)] fw-510'
                        : 'border-[var(--border-soft)] text-[var(--muted)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-[10px] text-[var(--meta)] mono">
                <span>Today: {prefs.dailyFocusMinutes}m · {prefs.completedPomodoros} blocks</span>
                <button
                  type="button"
                  onClick={() => {
                    const preset = POMODORO_PRESETS.find((p) => p.id === prefs.pomodoroPresetId) ?? POMODORO_PRESETS[1];
                    const next = {
                      ...prefs,
                      dailyFocusMinutes: prefs.dailyFocusMinutes + preset.focusMinutes,
                      completedPomodoros: prefs.completedPomodoros + 1,
                    };
                    setPrefs(next);
                    saveQoLPrefs(next);
                    ambientAudio.playCompletionChime();
                    showToast(`Logged +${preset.focusMinutes}m focus block!`);
                  }}
                  className="text-[var(--accent)] hover:underline cursor-pointer"
                >
                  + Log Block
                </button>
              </div>
            </div>

            {/* 4-4-4-4 Exam Calm Breathing Pacer */}
            <div className="pt-1.5 border-t border-[var(--border-soft)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Wind className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                {breathActive ? (
                  <span className="text-[11px] text-[var(--fg)] fw-510 truncate">
                    {breathPhase.label} · <span className="mono text-[var(--accent)]">{breathSecLeft}s</span>
                  </span>
                ) : (
                  <span className="text-[10.5px] text-[var(--muted)]">4-4-4-4 Box Breathing</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBreathActive((v) => !v);
                  setBreathTick(0);
                }}
                className="px-2 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[10px] text-[var(--fg)] cursor-pointer shrink-0"
              >
                {breathActive ? 'Stop' : 'Start'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Quick-Calc Scratchpad */}
      <div className="space-y-1.5">
        <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 flex items-center gap-1.5">
          <Calculator className="w-3 h-3 text-[var(--accent)]" />
          Quick-Calc Scratchpad
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!calcPreview) return;
            setCalcHistory((prev) => [{ expr: calcInput.trim(), result: calcPreview.value }, ...prev].slice(0, 6));
            setCalcInput('');
          }}
          className="p-2 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-1.5 text-[11px]"
        >
          <input
            type="text"
            value={calcInput}
            onChange={(e) => setCalcInput(e.target.value)}
            placeholder="2*pi*6371, 100 km to mi, bin(42)…"
            className="w-full h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[11px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none focus:border-[var(--accent)]"
          />
          {calcPreview && (
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="mono text-[11.5px] text-[var(--accent)] fw-510 truncate">{calcPreview.value}</span>
              <button
                type="button"
                onClick={() => onInsert(calcPreview.insertText, `Inserted ${calcPreview.value}`)}
                className="text-[10px] text-[var(--muted)] hover:text-[var(--fg)] shrink-0 cursor-pointer"
              >
                Insert
              </button>
            </div>
          )}
          {calcHistory.length > 0 && (
            <div className="pt-1 border-t border-[var(--border-soft)] space-y-0.5 max-h-24 overflow-y-auto">
              {calcHistory.map((h, i) => (
                <div key={i} className="flex items-center justify-between gap-2 text-[10px] mono text-[var(--muted)]">
                  <span className="truncate">{h.expr}</span>
                  <span className="text-[var(--fg)] shrink-0">{h.result}</span>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* 3. Interactive Periodic Table & Molar Mass */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setPtOpen((v) => !v)}
          className="w-full flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] hover:text-[var(--fg)] fw-510"
        >
          <span className="flex items-center gap-1.5">
            <Atom className="w-3 h-3 text-[var(--accent)]" />
            Periodic Table &amp; Molar Mass
          </span>
          <span className="mono">{ptOpen ? '−' : '+'}</span>
        </button>

        {ptOpen && (
          <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={molarFormula}
                onChange={(e) => setMolarFormula(e.target.value)}
                placeholder="Formula (e.g. C6H12O6)"
                className="flex-1 h-7 px-2 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] mono text-[11px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              />
              {molarResult && (
                <button
                  type="button"
                  onClick={() =>
                    onInsert(
                      `$M(\\mathrm{${molarResult.formula}}) = ${molarResult.totalMass.toFixed(3)}\\,\\mathrm{g/mol}$`,
                      `Inserted molar mass of ${molarResult.formula}`
                    )
                  }
                  className="px-2 h-7 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[10.5px] text-[var(--accent)] mono shrink-0 cursor-pointer"
                >
                  {molarResult.totalMass.toFixed(2)} g/mol
                </button>
              )}
            </div>

            <input
              type="text"
              value={ptQuery}
              onChange={(e) => setPtQuery(e.target.value)}
              placeholder="Search element (Au, 79, Carbon, halogen)…"
              className="w-full h-7 px-2 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] text-[11px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />

            <div className="grid grid-cols-3 gap-1 max-h-40 overflow-y-auto">
              {elements.map((el) => (
                <button
                  key={el.z}
                  type="button"
                  title={`${el.name} · ${el.mass} u · ${el.config}`}
                  onClick={() => onInsert(`$${formatIsotopeLatex(el)}$`, `Inserted ${el.name} (${el.symbol})`)}
                  className="p-1.5 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[9.5px] mono text-[var(--meta)]">
                    <span>{el.z}</span>
                    <span>{el.mass.toFixed(1)}</span>
                  </div>
                  <div className="mono text-[13px] fw-510 text-[var(--fg)]">{el.symbol}</div>
                  <div className="text-[9.5px] text-[var(--muted)] truncate">{el.name}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. LaTeX Snippet & Proof Macro Library */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setSnipOpen((v) => !v)}
          className="w-full flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] hover:text-[var(--fg)] fw-510"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[var(--accent)]" />
            LaTeX Snippets &amp; Proofs (25)
          </span>
          <span className="mono">{snipOpen ? '−' : '+'}</span>
        </button>

        {snipOpen && (
          <div className="p-2 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-1.5 text-[11px]">
            <input
              type="text"
              value={snipQuery}
              onChange={(e) => setSnipQuery(e.target.value)}
              placeholder="Filter (maxwell, bayes, matrix, proof)…"
              className="w-full h-7 px-2 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] text-[11px] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
            <div className="space-y-1 max-h-44 overflow-y-auto">
              {snippets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onInsert(s.latex, `Inserted ${s.name}`)}
                  className="w-full px-2 py-1.5 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-[var(--fg)] fw-510 truncate">{s.name}</div>
                    <div className="text-[9.5px] text-[var(--muted)] truncate">{s.description}</div>
                  </div>
                  <Plus className="w-3 h-3 text-[var(--accent)] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 5. Note Equation Index */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setEqOpen((v) => !v)}
          className="w-full flex items-center justify-between text-[10.5px] uppercase tracking-[0.06em] text-[var(--meta)] hover:text-[var(--fg)] fw-510"
        >
          <span className="flex items-center gap-1.5">
            <Sigma className="w-3 h-3 text-[var(--accent)]" />
            Note Equations ({noteEquations.length})
          </span>
          <span className="mono">{eqOpen ? '−' : '+'}</span>
        </button>

        {eqOpen && (
          <div className="p-2 rounded-[7px] border border-[var(--border-soft)] bg-[var(--surface)] space-y-1 max-h-40 overflow-y-auto text-[11px]">
            {noteEquations.length === 0 ? (
              <div className="text-[10.5px] text-[var(--muted)] py-1 text-center">No LaTeX equations in this note yet.</div>
            ) : (
              noteEquations.map((eq) => (
                <button
                  key={eq.index}
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(eq.latex);
                    showToast(`Copied Equation #${eq.index} LaTeX`);
                  }}
                  className="w-full px-2 py-1 rounded-[5px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="mono text-[10.5px] text-[var(--fg-2)] truncate">
                    ({eq.index}) {eq.latex}
                  </span>
                  <Copy className="w-3 h-3 text-[var(--meta)] shrink-0" />
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
