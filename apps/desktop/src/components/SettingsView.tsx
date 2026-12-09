import React, { useCallback, useEffect, useState } from 'react';
import { Check, Cpu, Download, Palette, RefreshCw, RotateCcw, ShieldCheck, Upload, Zap } from 'lucide-react';
import { THEMES } from '../lib/themes';
import {
  parseThemePackage,
  sanitizeCustomCss,
  serializeThemePackage,
} from '../lib/themeCustomizer';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { computeVaultStats } from '../lib/vaultStats';
import { parseVaultBundle, serializeVaultBundle } from '../lib/vaultBundle';
import { SettingsQoLSection } from './SettingsQoLSection';
import type { CodexRuntimeInfo } from '../../electron/codexAgent';

export const SettingsView: React.FC = () => {
  const {
    notes,
    vaultName,
    customFolders,
    themeId,
    setTheme,
    useSerifHeadings,
    toggleSerifHeadings,
    accentOverride,
    setAccentOverride,
    editorFontSize,
    setEditorFontSize,
    editorMaxWidth,
    setEditorMaxWidth,
    customCss,
    setCustomCss,
    codexConnected,
    codexPlan,
    setCodexModalOpen,
    aiProvider,
    apiBaseUrl,
    apiKey,
    apiModel,
    setAiConfig,
    setOnboardingOpen,
    showToast,
  } = useWorkspaceStore();

  const [runtimeInfo, setRuntimeInfo] = useState<CodexRuntimeInfo | null>(null);
  const [refreshingRuntime, setRefreshingRuntime] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importDraft, setImportDraft] = useState('');
  const cssCheck = sanitizeCustomCss(customCss);

  const handleExportTheme = () => {
    const activeTheme = THEMES.find((t) => t.id === themeId) || THEMES[0];
    const json = serializeThemePackage(
      `${activeTheme.name} Custom`,
      themeId,
      useSerifHeadings,
      { accentOverride, editorFontSize, editorMaxWidth, customCss }
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mushin-theme-${themeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported mushin-theme-${themeId}.json`);
  };

  const handleImportTheme = () => {
    const { pkg, error } = parseThemePackage(importDraft);
    if (!pkg) {
      showToast(error || 'Invalid theme package');
      return;
    }
    setTheme(pkg.baseThemeId);
    if (pkg.useSerifHeadings !== useSerifHeadings) toggleSerifHeadings();
    setAccentOverride(pkg.customizations.accentOverride);
    setEditorFontSize(pkg.customizations.editorFontSize);
    setEditorMaxWidth(pkg.customizations.editorMaxWidth);
    setCustomCss(pkg.customizations.customCss);
    setImportOpen(false);
    setImportDraft('');
    showToast(`Imported theme "${pkg.name}"`);
  };

  const loadRuntimeInfo = useCallback(async () => {
    if (!window.mushin?.codexRuntimeInfo) return;
    setRefreshingRuntime(true);
    try {
      const info = await window.mushin.codexRuntimeInfo();
      setRuntimeInfo(info);
    } catch {
      // ignore
    } finally {
      setRefreshingRuntime(false);
    }
  }, []);

  useEffect(() => {
    void loadRuntimeInfo();
    const timer = window.setInterval(() => {
      void loadRuntimeInfo();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [loadRuntimeInfo]);

  const formatAvgLatency = (ms: number | null | undefined) => {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
    if (ms < 1000) return `${Math.round(ms)}ms avg`;
    return `${(ms / 1000).toFixed(2)}s avg`;
  };

  return (
    <div className="h-full overflow-y-auto px-8 sm:px-12 py-8 bg-[var(--bg)]">
      <div className="max-w-[760px] mx-auto space-y-8">
        <div>
          <h1 className="text-[22px] tracking-[-0.02em] font-semibold text-[var(--fg)]">
            Appearance &amp; AI Providers
          </h1>
          <p className="text-[13px] text-[var(--muted)] mt-1">
            Centralized CSS token themes sourced from open-design &amp; recordmee. Zero cloud lock-in.
          </p>
        </div>

        {/* Vault Study Analytics Strip */}
        {(() => {
          const vs = computeVaultStats(notes);
          return (
            <div className="shell-outer">
              <div className="flex items-center justify-between px-3.5 py-2 text-[11.5px]">
                <span className="fw-510 text-[var(--fg)]">{vaultName} — Study Telemetry</span>
                <div className="flex items-center gap-2">
                  <span className="mono text-[10.5px] text-[var(--meta)]">~{vs.readingMinutes} min read</span>
                  <button
                    onClick={async () => {
                      const json = serializeVaultBundle(vaultName, customFolders, notes);
                      const filename = `${vaultName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mushin.json`;
                      if (window.mushin?.exportTextFile) {
                        const res = await window.mushin.exportTextFile(filename, json, 'Mushin Vault Backup', 'json');
                        if (res.ok) showToast(`Exported full vault backup: ${filename}`);
                      } else {
                        const blob = new Blob([json], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = filename;
                        a.click();
                        URL.revokeObjectURL(url);
                        showToast(`Downloaded ${filename}`);
                      }
                    }}
                    className="btn-quiet px-2 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[10.5px] text-[var(--fg-2)] hover:text-[var(--fg)]"
                  >
                    Backup Vault
                  </button>
                  <label className="btn-quiet px-2 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[10.5px] text-[var(--fg-2)] hover:text-[var(--fg)] cursor-pointer">
                    <span>Restore</span>
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const raw = typeof reader.result === 'string' ? reader.result : '';
                          const { bundle, error } = parseVaultBundle(raw);
                          if (!bundle) {
                            showToast(error || 'Invalid vault backup');
                            return;
                          }
                          useWorkspaceStore.setState({
                            vaultName: bundle.vaultName,
                            customFolders: bundle.customFolders,
                            notes: bundle.notes,
                            activeNoteId: bundle.notes[0].id,
                            openTabIds: [bundle.notes[0].id],
                          });
                          showToast(`Restored "${bundle.vaultName}" (${bundle.notes.length} notes)`);
                        };
                        reader.readAsText(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="shell-inner p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                {[
                  ['Notes', vs.noteCount],
                  ['Folders', vs.folderCount],
                  ['Words', vs.wordCount.toLocaleString()],
                  ['Equations', vs.equationCount],
                  ['Simulations', vs.artifactCount],
                ].map(([label, val]) => (
                  <div key={String(label)} className="p-2 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)]">
                    <div className="mono text-[15px] fw-510 text-[var(--fg)]">{val}</div>
                    <div className="text-[10.5px] text-[var(--meta)]">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Theme Grid */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-[12px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
            <Palette className="w-3.5 h-3.5" />
            <span>Built-In Theme Systems</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEMES.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className="btn-quiet text-left rounded-[10px] p-3 border flex flex-col justify-between gap-3"
                  style={{
                    backgroundColor: t.tokens.surface,
                    borderColor: active ? t.tokens.accent : t.tokens.border,
                    color: t.tokens.fg,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[13px] fw-510">{t.name}</div>
                      <div className="text-[11px] opacity-65 mt-0.5">{t.vibe}</div>
                    </div>
                    {active && (
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: t.tokens.accent, color: t.tokens.accentOn }}
                      >
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="mono text-[10px] opacity-50">{t.source}</span>
                    <div className="flex items-center gap-1">
                      {[t.tokens.bg, t.tokens.surfaceElevated, t.tokens.accent].map((hex, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-full border border-white/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Typography, Accent, Width & Custom CSS Snippets */}
        <section className="shell-outer">
          <div className="shell-inner divide-y divide-[var(--border-soft)]">
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-[13px] fw-510 text-[var(--fg)]">Editorial Serif Document Headings</div>
                <div className="text-[12px] text-[var(--muted)] mt-0.5">
                  Pairs New York / Georgia headings with Inter UI controls and tabular monospace metadata.
                </div>
              </div>
              <button
                onClick={toggleSerifHeadings}
                className="btn-quiet px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] fw-510 text-[var(--fg)] shrink-0"
              >
                {useSerifHeadings ? 'Serif Enabled' : 'Pure Sans'}
              </button>
            </div>

            <div className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[13px] fw-510 text-[var(--fg)]">Accent Color Override</div>
                <div className="text-[12px] text-[var(--muted)] mt-0.5">
                  Customize the active highlight token across editor, graph, and interactive artifacts.
                </div>
              </div>
              <div className="flex items-center gap-2">
                {['#5e6ad2', '#F6821F', '#c084fc', '#22c55e', '#c0a47b', '#38bdf8'].map((hex) => (
                  <button
                    key={hex}
                    onClick={() => setAccentOverride(hex)}
                    title={hex}
                    className="w-5 h-5 rounded-full border transition-transform hover:scale-110"
                    style={{
                      backgroundColor: hex,
                      borderColor: accentOverride === hex ? 'var(--fg)' : 'rgba(255,255,255,0.2)',
                    }}
                  />
                ))}
                {accentOverride && (
                  <button
                    onClick={() => setAccentOverride(null)}
                    title="Reset to theme default"
                    className="btn-quiet px-2 py-1 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-[12px]">
                <div className="flex justify-between">
                  <span className="fw-510 text-[var(--fg)]">Editor Font Size</span>
                  <span className="mono text-[var(--muted)]">{editorFontSize}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={19}
                  value={editorFontSize}
                  onChange={(e) => setEditorFontSize(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <div className="space-y-1.5 text-[12px]">
                <div className="fw-510 text-[var(--fg)]">Reading Column Width</div>
                <div className="inline-flex rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11.5px]">
                  {[
                    { label: 'Compact', val: 620 },
                    { label: 'Standard', val: 720 },
                    { label: 'Wide', val: 860 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      onClick={() => setEditorMaxWidth(opt.val)}
                      className={`px-2.5 py-1 rounded-[4px] ${
                        editorMaxWidth === opt.val
                          ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] fw-510 text-[var(--fg)]">Custom CSS Snippets (Sandboxed)</div>
                  <div className="text-[11.5px] text-[var(--muted)]">
                    Live-applied to your workspace. External `@import` and `url(http...)` calls are automatically blocked.
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={handleExportTheme}
                    className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    onClick={() => setImportOpen((o) => !o)}
                    className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11.5px] text-[var(--fg-2)] hover:text-[var(--fg)] flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Import</span>
                  </button>
                </div>
              </div>

              <textarea
                value={customCss}
                onChange={(e) => setCustomCss(e.target.value)}
                rows={4}
                spellCheck={false}
                placeholder="/* Example: .serif-heading { letter-spacing: -0.03em; } */"
                className="w-full p-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] mono text-[12px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none resize-y select-text"
              />
              {cssCheck.blockedCount > 0 && (
                <div className="text-[11px] text-amber-400 mono">
                  Blocked {cssCheck.blockedCount} external CSS resource reference(s) for local-first privacy.
                </div>
              )}

              {importOpen && (
                <div className="pt-2 space-y-2">
                  <textarea
                    value={importDraft}
                    onChange={(e) => setImportDraft(e.target.value)}
                    rows={4}
                    placeholder='Paste mushin-theme-v1 JSON here…'
                    className="w-full p-2.5 rounded-[7px] border border-[var(--accent)] bg-[var(--bg)] mono text-[11.5px] text-[var(--fg)] outline-none select-text"
                  />
                  <button
                    onClick={handleImportTheme}
                    className="btn-tactile px-3 py-1.5 rounded-[6px] text-[12px] fw-510"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Apply Imported Theme
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* AI Providers & Live Runtime Speed */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
              <Cpu className="w-3.5 h-3.5" />
              <span>AI Runtime &amp; Subscription Auth</span>
            </div>
            <button
              onClick={() => void loadRuntimeInfo()}
              disabled={refreshingRuntime}
              className="btn-quiet px-2 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[11px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3 h-3 ${refreshingRuntime ? 'animate-spin' : ''}`} />
              <span>Refresh Status</span>
            </button>
          </div>

          <div className="shell-outer">
            <div className="shell-inner divide-y divide-[var(--border-soft)]">
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] fw-510 text-[var(--fg)]">Sign in with ChatGPT (Codex)</span>
                    <span className="mono text-[10.5px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--muted)]">
                      {codexConnected ? codexPlan : 'Not Connected'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--muted)] mt-1">
                    Uses official OAuth 2.0 + PKCE (`chatgpt.tokens.use.direct`) stored in macOS Keychain. $0 API billing.
                  </p>
                </div>
                <button
                  onClick={() => setCodexModalOpen(true)}
                  className="btn-tactile px-3 py-1.5 rounded-[6px] text-[12px] fw-510 shrink-0"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                >
                  {codexConnected ? 'Manage' : 'Connect'}
                </button>
              </div>

              {/* Persistent Warm Codex App-Server Status */}
              <div className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Zap className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="text-[13px] fw-510 text-[var(--fg)]">Persistent Codex App-Server</span>
                    <span
                      className="mono text-[10.5px] px-1.5 py-0.5 rounded border flex items-center gap-1.5"
                      style={{
                        borderColor: runtimeInfo?.appServerReady ? 'var(--accent)' : 'var(--border)',
                        color: runtimeInfo?.appServerReady ? 'var(--accent)' : 'var(--muted)',
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: runtimeInfo?.appServerReady ? 'var(--accent)' : 'var(--meta)',
                        }}
                      />
                      {runtimeInfo?.appServerReady ? 'Warm & Ready' : 'Standby / Fallback'}
                    </span>
                    {formatAvgLatency(runtimeInfo?.avgLatencyMs) && (
                      <span className="mono text-[10.5px] text-[var(--meta)]">
                        {formatAvgLatency(runtimeInfo?.avgLatencyMs)}
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--muted)] mt-1">
                    Keeps a warm JSON-RPC Codex daemon with reusable Q&amp;A and Math threads — eliminates cold-start lag
                    {runtimeInfo?.codexVersion ? ` (${runtimeInfo.codexVersion})` : ''}.
                  </p>
                </div>
                <span className="mono text-[11px] text-[var(--muted)] shrink-0">
                  {runtimeInfo?.defaultModel || 'auto'}
                </span>
              </div>

              {/* Local Ollama Fast Math Tier Status */}
              <div className="p-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] fw-510 text-[var(--fg)]">Local Ollama Fast Math</span>
                    <span
                      className="mono text-[10.5px] px-1.5 py-0.5 rounded border flex items-center gap-1.5"
                      style={{
                        borderColor: runtimeInfo?.ollamaReady ? 'var(--accent)' : 'var(--border)',
                        color: runtimeInfo?.ollamaReady ? 'var(--accent)' : 'var(--muted)',
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          backgroundColor: runtimeInfo?.ollamaReady ? 'var(--accent)' : 'var(--meta)',
                        }}
                      />
                      {runtimeInfo?.ollamaReady
                        ? `Hot · ${runtimeInfo.ollamaModel || 'Local Model'}`
                        : 'Not Running'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--muted)] mt-1">
                    ~100ms offline Metal-accelerated <span className="kbd">⌘M</span> math interpretation when running locally.
                  </p>
                  {!runtimeInfo?.ollamaReady && (
                    <div className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--fg-2)]">
                      <span className="text-[var(--muted)]">Fast math tip:</span>
                      <code className="mono text-[11px] text-[var(--fg)]">ollama pull qwen2.5-math:1.5b</code>
                    </div>
                  )}
                </div>
                <span className="mono text-[11px] text-[var(--muted)] shrink-0">localhost:11434</span>
              </div>
              {/* Universal AI Provider Selector (Codex / Ollama / Custom API Key) */}
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[13px] fw-510 text-[var(--fg)]">Active Studio &amp; Study AI Engine</div>
                    <p className="text-[12px] text-[var(--muted)] mt-0.5">
                      Use your ChatGPT/Codex subscription, 100% offline Ollama, or any OpenAI-compatible API key.
                    </p>
                  </div>
                  <button
                    onClick={() => setOnboardingOpen(true)}
                    className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11.5px] text-[var(--fg-2)] hover:text-[var(--fg)] shrink-0"
                  >
                    Setup Wizard
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[12px]">
                  {(
                    [
                      { id: 'codex', label: 'Codex CLI', sub: 'ChatGPT Sub' },
                      { id: 'ollama', label: 'Local Ollama', sub: '100% Offline' },
                      { id: 'api', label: 'API Key', sub: 'OpenAI / OpenRouter' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setAiConfig({ provider: opt.id });
                        showToast(`AI engine switched to ${opt.label}`);
                      }}
                      className={`p-2.5 rounded-[7px] border text-left transition-colors ${
                        aiProvider === opt.id
                          ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--fg)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      <div className="fw-510">{opt.label}</div>
                      <div className="mono text-[10px] text-[var(--meta)] mt-0.5">{opt.sub}</div>
                    </button>
                  ))}
                </div>

                {aiProvider === 'api' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[12px]">
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--muted)]">Base URL</span>
                      <input
                        value={apiBaseUrl}
                        onChange={(e) => setAiConfig({ apiBaseUrl: e.target.value })}
                        placeholder="https://api.openai.com/v1"
                        className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11px] outline-none focus:border-[var(--accent)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--muted)]">Model</span>
                      <input
                        value={apiModel}
                        onChange={(e) => setAiConfig({ apiModel: e.target.value })}
                        placeholder="gpt-4o-mini"
                        className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11px] outline-none focus:border-[var(--accent)]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-[var(--muted)]">API Key (stored locally)</span>
                      <input
                        type="password"
                        value={apiKey}
                        onChange={(e) => setAiConfig({ apiKey: e.target.value })}
                        placeholder="sk-..."
                        className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11px] outline-none focus:border-[var(--accent)]"
                      />
                    </label>
                  </div>
                )}

                {aiProvider === 'ollama' && (
                  <label className="block space-y-1 pt-1 text-[12px]">
                    <span className="text-[11px] text-[var(--muted)]">Ollama Model Name (blank = auto-detect)</span>
                    <input
                      value={apiModel}
                      onChange={(e) => setAiConfig({ apiModel: e.target.value })}
                      placeholder={runtimeInfo?.ollamaModel || 'qwen2.5-math:1.5b'}
                      className="w-full max-w-[280px] h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11.5px] outline-none focus:border-[var(--accent)]"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11.5px] text-[var(--muted)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Local-first guarantee: Notes are never sent to cloud models without explicit tool approval.</span>
          </div>
        </section>

        <SettingsQoLSection />
      </div>
    </div>
  );
};
