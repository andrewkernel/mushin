import React, { useCallback, useEffect, useState } from 'react';
import { Check, Cpu, Palette, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { THEMES } from '../lib/themes';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import type { CodexRuntimeInfo } from '../../electron/codexAgent';

export const SettingsView: React.FC = () => {
  const {
    themeId,
    setTheme,
    useSerifHeadings,
    toggleSerifHeadings,
    codexConnected,
    codexPlan,
    setCodexModalOpen,
  } = useWorkspaceStore();

  const [runtimeInfo, setRuntimeInfo] = useState<CodexRuntimeInfo | null>(null);
  const [refreshingRuntime, setRefreshingRuntime] = useState(false);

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

        {/* Typography Toggle */}
        <section className="shell-outer">
          <div className="shell-inner p-4 flex items-center justify-between">
            <div>
              <div className="text-[13px] fw-510 text-[var(--fg)]">Editorial Serif Document Headings</div>
              <div className="text-[12px] text-[var(--muted)] mt-0.5">
                Pairs New York / Georgia headings with Inter UI controls and tabular monospace metadata.
              </div>
            </div>
            <button
              onClick={toggleSerifHeadings}
              className="btn-quiet px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] fw-510 text-[var(--fg)]"
            >
              {useSerifHeadings ? 'Serif Enabled' : 'Pure Sans'}
            </button>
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
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11.5px] text-[var(--muted)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Local-first guarantee: Notes are never sent to cloud models without explicit tool approval.</span>
          </div>
        </section>
      </div>
    </div>
  );
};
