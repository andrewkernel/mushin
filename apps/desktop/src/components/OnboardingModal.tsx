import React, { useState } from 'react';
import { Check, Cpu, FolderOpen, Palette, Sparkles, X } from 'lucide-react';
import { THEMES } from '../lib/themes';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { MushinLogo } from './MushinLogo';

interface OnboardingModalProps {
  onOpenVault: () => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onOpenVault }) => {
  const {
    onboardingOpen,
    completeOnboarding,
    themeId,
    setTheme,
    vaultName,
    vaultPath,
    aiProvider,
    apiBaseUrl,
    apiKey,
    apiModel,
    setAiConfig,
  } = useWorkspaceStore();

  const [step, setStep] = useState<0 | 1 | 2>(0);

  if (!onboardingOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-4">
      <div className="w-full max-w-[540px] shell-outer shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 text-[12.5px]">
          <div className="flex items-center gap-2">
            <MushinLogo size={18} />
            <span className="fw-510 text-[var(--fg)]">Welcome to Mushin</span>
            <span className="mono text-[10.5px] text-[var(--meta)]">Step {step + 1} / 3</span>
          </div>
          <button
            onClick={completeOnboarding}
            title="Skip setup"
            className="text-[var(--muted)] hover:text-[var(--fg)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="shell-inner p-5 space-y-5">
          {step === 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[12px] text-[var(--accent)] fw-510">
                <Palette className="w-4 h-4" />
                <span>1. Choose your workspace surface</span>
              </div>
              <p className="text-[12.5px] text-[var(--muted)]">
                Mushin is a local-first STEM workspace for math, lectures, and exam prep. Pick a calm theme—you can customize colors &amp; fonts anytime.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {THEMES.slice(0, 6).map((t) => {
                  const active = t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTheme(t.id)}
                      className={`p-2.5 rounded-[7px] border text-left transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--surface-elevated)]'
                          : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] fw-510 text-[var(--fg)] truncate">{t.name}</span>
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/15"
                          style={{ backgroundColor: t.tokens.accent }}
                        />
                      </div>
                      <div className="text-[10.5px] text-[var(--meta)] mt-0.5 truncate">{t.source}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[12px] text-[var(--accent)] fw-510">
                <FolderOpen className="w-4 h-4" />
                <span>2. Connect your local notes folder</span>
              </div>
              <p className="text-[12.5px] text-[var(--muted)]">
                Your notes stay as plain <code className="mono">.md</code> files on your machine (100% Obsidian-compatible). Open an existing vault or start with the built-in STEM sample vault.
              </p>
              <div className="p-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[12.5px] fw-510 text-[var(--fg)] truncate">{vaultName}</div>
                  <div className="mono text-[10.5px] text-[var(--meta)] truncate">
                    {vaultPath || 'Built-in MIT-STEM sample vault'}
                  </div>
                </div>
                <button
                  onClick={() => void onOpenVault()}
                  className="btn-quiet px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[12px] text-[var(--fg)] hover:border-[var(--accent)] shrink-0"
                >
                  Choose Folder…
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[12px] text-[var(--accent)] fw-510">
                <Cpu className="w-4 h-4" />
                <span>3. Pick your AI study engine</span>
              </div>
              <p className="text-[12.5px] text-[var(--muted)]">
                Powers Background Studio reports, practice quizzes, and <span className="kbd">⌘M</span> math interpretation. You can switch anytime in Settings.
              </p>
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
                    onClick={() => setAiConfig({ provider: opt.id })}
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
                  <input
                    value={apiBaseUrl}
                    onChange={(e) => setAiConfig({ apiBaseUrl: e.target.value })}
                    placeholder="https://api.openai.com/v1"
                    className="h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11px] outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setAiConfig({ apiKey: e.target.value })}
                    placeholder="API Key (sk-...)"
                    className="h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11px] outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    value={apiModel}
                    onChange={(e) => setAiConfig({ apiModel: e.target.value })}
                    placeholder="Model (e.g. gpt-4o-mini)"
                    className="sm:col-span-2 h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] mono text-[11px] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-soft)]">
            <button
              onClick={() => (step === 0 ? completeOnboarding() : setStep((s) => (s - 1) as 0 | 1 | 2))}
              className="btn-quiet px-3 py-1.5 rounded-[6px] text-[12px] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              {step === 0 ? 'Skip for now' : 'Back'}
            </button>
            {step < 2 ? (
              <button
                onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2)}
                className="btn-tactile px-4 py-1.5 rounded-[7px] text-[12.5px] fw-510 flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
              >
                <span>Continue</span>
              </button>
            ) : (
              <button
                onClick={completeOnboarding}
                className="btn-tactile px-4 py-1.5 rounded-[7px] text-[12.5px] fw-510 flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Start Studying</span>
                <Check className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
