import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, FileText, Sliders, Sparkles } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import {
  applyQoLPrefsToDocument,
  loadQoLPrefs,
  saveQoLPrefs,
  type EditorFontFamily,
  type EditorQoLPrefs,
  type ReadingWidth,
} from '../lib/editorPrefs';
import { analyzeVaultHealth, formatVaultHealthMarkdown } from '../lib/vaultHealth';

export const SettingsQoLSection: React.FC = () => {
  const { notes, setActiveNote, setMode, createNewNote, showToast } = useWorkspaceStore();
  const [prefs, setPrefs] = useState<EditorQoLPrefs>(() => loadQoLPrefs());

  useEffect(() => {
    applyQoLPrefsToDocument(prefs);
  }, [prefs]);

  const updatePref = <K extends keyof EditorQoLPrefs>(key: K, val: EditorQoLPrefs[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      saveQoLPrefs(next);
      return next;
    });
  };

  const health = useMemo(() => analyzeVaultHealth(notes), [notes]);

  const jumpToNote = (id: string) => {
    setActiveNote(id);
    setMode('editor');
  };

  return (
    <>
      {/* Typography, Reading & Accessibility */}
      <section className="space-y-3">
        <div>
          <h2 className="text-[14px] fw-510 text-[var(--fg)] flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-[var(--accent)]" />
            Typography, Reading &amp; Accessibility
          </h2>
          <p className="text-[12px] text-[var(--muted)] mt-0.5">
            Tune font family, column width, spacing, contrast rings, and sensory focus helpers.
          </p>
        </div>

        <div className="shell-outer">
          <div className="shell-inner p-4 space-y-4 text-[12px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Font Family */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--muted)] fw-510">Editor Font Family</div>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'sans', label: 'Sans' },
                      { id: 'serif', label: 'Serif' },
                      { id: 'mono', label: 'Mono' },
                      { id: 'dyslexic', label: 'Open' },
                    ] as { id: EditorFontFamily; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updatePref('fontFamily', f.id)}
                      className={`py-1.5 rounded-[6px] border text-[11.5px] cursor-pointer ${
                        prefs.fontFamily === f.id
                          ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reading Width */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-[var(--muted)] fw-510">Reading Column Width</div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'narrow', label: 'Narrow (64ch)' },
                      { id: 'balanced', label: 'Balanced (78ch)' },
                      { id: 'wide', label: 'Wide (104ch)' },
                    ] as { id: ReadingWidth; label: string }[]
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => updatePref('readingWidth', w.id)}
                      className={`py-1.5 px-1.5 rounded-[6px] border text-[11px] truncate cursor-pointer ${
                        prefs.readingWidth === w.id
                          ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size Slider */}
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[var(--muted)]">
                  <span>Editor Font Size</span>
                  <span className="mono text-[var(--fg)]">{prefs.fontSizePx}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={22}
                  step={1}
                  value={prefs.fontSizePx}
                  onChange={(e) => updatePref('fontSizePx', Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              {/* Line Height Slider */}
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[var(--muted)]">
                  <span>Line Height</span>
                  <span className="mono text-[var(--fg)]">{prefs.lineHeight.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.4}
                  max={2.1}
                  step={0.04}
                  value={prefs.lineHeight}
                  onChange={(e) => updatePref('lineHeight', Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-soft)]">
              {(
                [
                  ['highContrastFocus', 'High-Contrast Focus Ring'],
                  ['reducedMotion', 'Reduced Motion Animations'],
                  ['compactSidebar', 'Compact Sidebar Density'],
                  ['showWordCounts', 'Show Sidebar Word Counts'],
                  ['keyClickAudio', 'Subtle Mechanical Keyclicks'],
                  ['eyeStrainReminder', '20-20-20 Eye-Strain Reminder'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] cursor-pointer"
                >
                  <span className="text-[11.5px] text-[var(--fg-2)]">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => updatePref(key, e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Vault Health & Diagnostics */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-[14px] fw-510 text-[var(--fg)] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[var(--accent)]" />
              Vault Health &amp; Diagnostics
            </h2>
            <p className="text-[12px] text-[var(--muted)] mt-0.5">
              Offline audit of broken wikilinks, unbalanced LaTeX, orphan notes, stubs, and duplicates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const md = formatVaultHealthMarkdown(health);
              createNewNote('Vault Health Report', 'Reports', md);
              setMode('editor');
              showToast('Saved Vault Health Report to Reports');
            }}
            className="btn-quiet px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[11.5px] text-[var(--fg)] flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--accent)]" />
            Export Health Report
          </button>
        </div>

        <div className="shell-outer">
          <div className="shell-inner p-4 space-y-4 text-[12px]">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] uppercase text-[var(--meta)]">Health Score</div>
                <div className="mono text-[18px] fw-510 text-[var(--accent)]">{health.score}/100</div>
              </div>
              <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] uppercase text-[var(--meta)]">Broken Links</div>
                <div className="mono text-[16px] fw-510 text-[var(--fg)]">{health.brokenLinks.length}</div>
              </div>
              <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] uppercase text-[var(--meta)]">LaTeX Issues</div>
                <div className="mono text-[16px] fw-510 text-[var(--fg)]">{health.unbalancedLatex.length}</div>
              </div>
              <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] uppercase text-[var(--meta)]">Orphan Notes</div>
                <div className="mono text-[16px] fw-510 text-[var(--fg)]">{health.orphanNotes.length}</div>
              </div>
              <div className="p-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <div className="text-[10px] uppercase text-[var(--meta)]">Vault Size</div>
                <div className="mono text-[16px] fw-510 text-[var(--fg)]">{(health.totalBytes / 1024).toFixed(1)} KB</div>
              </div>
            </div>

            {health.brokenLinks.length === 0 &&
            health.unbalancedLatex.length === 0 &&
            health.duplicateTitles.length === 0 ? (
              <div className="flex items-center gap-2 text-[12px] text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Zero broken wikilinks, zero unbalanced LaTeX blocks, and zero duplicate titles!</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {health.brokenLinks.slice(0, 6).map((b, i) => (
                  <button
                    key={`bl-${i}`}
                    type="button"
                    onClick={() => jumpToNote(b.noteId)}
                    className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-[var(--fg-2)] truncate">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">{b.noteTitle}</span>
                      <span className="mono text-[10.5px] text-[var(--meta)]">→ [[{b.target}]]</span>
                    </span>
                    <span className="text-[10.5px] text-[var(--accent)] shrink-0">Jump →</span>
                  </button>
                ))}
                {health.unbalancedLatex.slice(0, 6).map((u) => (
                  <button
                    key={`lx-${u.id}`}
                    type="button"
                    onClick={() => jumpToNote(u.id)}
                    className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-[var(--fg-2)] truncate">
                      <Sparkles className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span className="truncate">{u.title}</span>
                      <span className="text-[10.5px] text-[var(--meta)]">{u.reason}</span>
                    </span>
                    <span className="text-[10.5px] text-[var(--accent)] shrink-0">Fix →</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
};
