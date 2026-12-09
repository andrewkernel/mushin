import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Search, ShieldCheck, X } from 'lucide-react';
import { THEMES } from '../lib/themes';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

interface OverlaysProps {
  onOpenVault: () => void;
  onExportHtml: () => void;
}

export const Overlays: React.FC<OverlaysProps> = ({ onOpenVault, onExportHtml }) => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    codexModalOpen,
    setCodexModalOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    quickCaptureOpen,
    setQuickCaptureOpen,
    codexConnected,
    codexPlan,
    connectCodex,
    disconnectCodex,
    notes,
    activeNoteId,
    updateNoteContent,
    setActiveNote,
    setMode,
    setTheme,
    createNewNote,
    toastMessage,
    showToast,
  } = useWorkspaceStore();

  const [query, setQuery] = useState('');
  const [captureText, setCaptureText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const captureRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setQuickCaptureOpen(!quickCaptureOpen);
      } else if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
        setCodexModalOpen(false);
        setShortcutsModalOpen(false);
        setQuickCaptureOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commandPaletteOpen,
    quickCaptureOpen,
    setCommandPaletteOpen,
    setCodexModalOpen,
    setShortcutsModalOpen,
    setQuickCaptureOpen,
  ]);

  useEffect(() => {
    if (quickCaptureOpen) {
      setTimeout(() => captureRef.current?.focus(), 20);
    }
  }, [quickCaptureOpen]);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const commands = useMemo(() => {
    const items: Array<{ label: string; group: string; run: () => void }> = [
      { label: 'New Note', group: 'Action', run: () => createNewNote() },
      { label: 'Open Obsidian Vault / Local Folder…', group: 'Vault', run: onOpenVault },
      { label: 'Export Current Note as Portable Interactive HTML', group: 'Share', run: onExportHtml },
      { label: 'Open Knowledge Graph & Mind Map', group: 'View', run: () => setMode('graph') },
      { label: 'Open Lecture Audio Intelligence', group: 'View', run: () => setMode('audio') },
      { label: 'Start Active Practice Session', group: 'View', run: () => setMode('practice') },
      { label: 'Open Appearance & AI Provider Settings', group: 'View', run: () => setMode('settings') },
      { label: 'Manage ChatGPT / Codex Subscription Auth', group: 'AI', run: () => setCodexModalOpen(true) },
      ...notes.map((n) => ({
        label: `Open Note: ${n.title}`,
        group: n.folder,
        run: () => setActiveNote(n.id),
      })),
      ...THEMES.map((t) => ({
        label: `Theme → ${t.name}`,
        group: 'Theme',
        run: () => {
          setTheme(t.id);
          showToast(`Switched theme to ${t.name}`);
        },
      })),
    ];

    if (!query.trim()) return items.slice(0, 12);
    const q = query.toLowerCase();
    return items.filter((i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q));
  }, [query, notes, createNewNote, onOpenVault, onExportHtml, setMode, setCodexModalOpen, setActiveNote, setTheme, showToast]);

  return (
    <>
      {/* ⌘K Command Palette */}
      <AnimatePresence>
        {commandPaletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setCommandPaletteOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.52)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[480px] shadow-2xl"
            >
              <div className="shell-inner overflow-hidden">
                <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-[var(--border-soft)]">
                  <Search className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Jump to note, switch theme, or run command…"
                    className="w-full bg-transparent text-[13px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                  />
                  <span className="kbd">ESC</span>
                </div>
                <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                  {commands.map((cmd, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        cmd.run();
                        setCommandPaletteOpen(false);
                      }}
                      className="btn-quiet w-full text-left px-2.5 py-2 rounded-[6px] flex items-center justify-between text-[12.5px] text-[var(--fg-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
                    >
                      <span className="truncate">{cmd.label}</span>
                      <span className="mono text-[10.5px] text-[var(--meta)] ml-2 shrink-0">{cmd.group}</span>
                    </button>
                  ))}
                  {commands.length === 0 && (
                    <div className="py-6 text-center text-[12px] text-[var(--muted)]">No matching commands</div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sign in with ChatGPT (Codex) Modal */}
      <AnimatePresence>
        {codexModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setCodexModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[430px] shadow-2xl"
            >
              <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                <span className="fw-510 text-[var(--fg)]">Codex Subscription Integration</span>
                <button
                  onClick={() => setCodexModalOpen(false)}
                  className="text-[var(--muted)] hover:text-[var(--fg)]"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="shell-inner p-4 space-y-4">
                <p className="text-[12.5px] leading-relaxed text-[var(--fg-2)]">
                  Connect your existing ChatGPT Plus, Pro, or Business subscription via official OAuth 2.0 + PKCE (
                  <span className="mono text-[11px] text-[var(--fg)]">chatgpt.tokens.use.direct</span>). Tokens are
                  encrypted in macOS Keychain—zero extra API billing.
                </p>

                <div className="space-y-1.5">
                  {['ChatGPT Plus', 'ChatGPT Pro', 'ChatGPT Business'].map((plan) => {
                    const active = codexConnected && codexPlan === plan;
                    return (
                      <button
                        key={plan}
                        onClick={() => {
                          connectCodex(plan);
                          showToast(`Connected via ${plan} OAuth`);
                        }}
                        className="btn-quiet w-full px-3 py-2 rounded-[6px] border flex items-center justify-between text-[12.5px]"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          backgroundColor: 'var(--bg)',
                        }}
                      >
                        <span className="text-[var(--fg)] fw-510">{plan}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  <span>All MCP workspace tools require scoped permission and support full undo.</span>
                </div>

                {codexConnected && (
                  <button
                    onClick={() => {
                      disconnectCodex();
                      showToast('Disconnected Codex — local fallback active');
                    }}
                    className="btn-quiet w-full py-1.5 rounded-[6px] border border-[var(--border)] text-[12px] text-[var(--muted)] hover:text-[var(--fg)]"
                  >
                    Disconnect Subscription (Use Local Models Only)
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Capture Modal (⌘⇧N) */}
      <AnimatePresence>
        {quickCaptureOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setQuickCaptureOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[16vh] px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.52)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[480px] shadow-2xl"
            >
              <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                <span className="fw-510 text-[var(--fg)]">Quick Capture</span>
                <span className="kbd">⌘⇧N</span>
              </div>
              <div className="shell-inner p-3.5 space-y-3">
                <textarea
                  ref={captureRef}
                  value={captureText}
                  onChange={(e) => setCaptureText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && captureText.trim()) {
                      e.preventDefault();
                      const active = notes.find((n) => n.id === activeNoteId) || notes[0];
                      if (active) {
                        updateNoteContent(active.id, `${active.content.trimEnd()}\n\n${captureText.trim()}`);
                        showToast(`Appended quick capture to "${active.title}"`);
                      }
                      setCaptureText('');
                      setQuickCaptureOpen(false);
                    }
                  }}
                  rows={4}
                  placeholder="Jot an idea, formula ($E = mc^2$), or lecture note… Press ⌘Enter to append to active note."
                  className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-[7px] p-2.5 text-[13px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none resize-none select-text"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      if (!captureText.trim()) return;
                      const firstLine = captureText.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 40);
                      createNewNote(firstLine || 'Quick Note', 'Inbox', captureText.trim());
                      setCaptureText('');
                      setQuickCaptureOpen(false);
                      showToast('Created new note in Inbox');
                    }}
                    className="btn-quiet px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)]"
                  >
                    Save as New Note
                  </button>
                  <button
                    onClick={() => {
                      if (!captureText.trim()) return;
                      const active = notes.find((n) => n.id === activeNoteId) || notes[0];
                      if (active) {
                        updateNoteContent(active.id, `${active.content.trimEnd()}\n\n${captureText.trim()}`);
                        showToast(`Appended to "${active.title}"`);
                      }
                      setCaptureText('');
                      setQuickCaptureOpen(false);
                    }}
                    className="btn-tactile px-3 py-1.5 rounded-[6px] text-[12px] fw-510"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Append to Active Note (⌘↵)
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Keyboard Shortcuts Cheatsheet Modal (⌘/) */}
      <AnimatePresence>
        {shortcutsModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setShortcutsModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[440px] shadow-2xl"
            >
              <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                <span className="fw-510 text-[var(--fg)]">Keyboard Shortcuts</span>
                <button
                  onClick={() => setShortcutsModalOpen(false)}
                  className="text-[var(--muted)] hover:text-[var(--fg)]"
                  aria-label="Close shortcuts"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="shell-inner p-3 divide-y divide-[var(--border-soft)] text-[12.5px]">
                {[
                  ['Full-Text Search & Command Palette', '⌘K'],
                  ['Toggle Codex Agent Drawer', '⌘L'],
                  ['AI Universal Math Interpreter', '⌘M'],
                  ['Accept Math / Chemistry Preview', 'Space / Tab'],
                  ['Switch Math Grouping (x²+4 ↔ x²⁺⁴)', '↑ / ↓'],
                  ['Insert Block / Sim (/plot, /fourier, /compute)', '/'],
                  ['Paste Inline Screenshot into Note', '⌘V'],
                  ['Export Print-Ready PDF', '⌘P'],
                  ['Toggle Focus / Zen Mode', '⌘⇧F'],
                  ['Quick Capture Fleeting Note', '⌘⇧N'],
                  ['Toggle Left Sidebar', '⌘\\'],
                  ['Close Active Tab', '⌘W'],
                  ['Switch Tabs 1–8', '⌘1 – ⌘8'],
                  ['Show Keyboard Shortcuts', '⌘/'],
                ].map(([label, keys]) => (
                  <div key={label} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-[var(--fg-2)]">{label}</span>
                    <span className="kbd">{keys}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Bottom-Center Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] text-[12px] text-[var(--fg)] shadow-xl"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
