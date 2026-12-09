import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calculator, Check, Copy, CornerDownLeft, Search, ShieldCheck, X } from 'lucide-react';
import { THEMES } from '../lib/themes';
import { evaluateQuickQuery } from '../lib/quickCalc';
import { searchLatexSnippets } from '../lib/latexSnippets';
import {
  appendEquationAppendix,
  cleanupWhitespace,
  deduplicateListItems,
  extractOpenTodosSummary,
  formatMarkdownTables,
  generateTableOfContents,
  normalizeLatexDelimiters,
  polishTypography,
  sortBulletLists,
  stripMarkdownToPlainText,
  toggleListStyle,
} from '../lib/textTransforms';
import { ambientAudio, type AmbientMode } from '../lib/ambientAudio';
import { exportVaultBibtex, extractVaultCitations } from '../lib/citations';
import { markdownToIpynb } from '../lib/jupyterCodec';
import { buildAcademicLatexDocument, buildSlideDeckHtml } from '../lib/academicTemplates';
import {
  extractConceptGlossary,
  extractSymbolTable,
  formatGlossaryMarkdown,
} from '../lib/glossaryEngine';
import { compileDailyLectureDigest } from '../lib/aiStudyEngines';
import { buildYearInResearchWrapped, computeWcagContrast } from '../lib/platformEngines';
import { buildMushinDeepLink } from '../lib/interopEngines';
import {
  exportFormulaIndexMarkdown,
  extractVaultFormulaIndex,
  filterFormulaIndex,
  type FormulaIndexKind,
} from '../lib/formulaIndex';
import { MathBlock } from './MathText';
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
    themeId,
    setTheme,
    toggleFocusMode,
    createNewNote,
    toastMessage,
    showToast,
  } = useWorkspaceStore();

  const [query, setQuery] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickIdx, setQuickIdx] = useState(0);
  const [vaultReplaceOpen, setVaultReplaceOpen] = useState(false);
  const [vaultFind, setVaultFind] = useState('');
  const [vaultReplace, setVaultReplace] = useState('');
  const [vaultCase, setVaultCase] = useState(false);
  const [formulaIndexOpen, setFormulaIndexOpen] = useState(false);
  const [formulaQuery, setFormulaQuery] = useState('');
  const [formulaFilter, setFormulaFilter] = useState<'all' | FormulaIndexKind>('all');
  const [captureText, setCaptureText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const captureRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen(false);
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setCommandPaletteOpen(false);
        setVaultReplaceOpen(false);
        setQuickOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setCommandPaletteOpen(false);
        setQuickOpen(false);
        setFormulaIndexOpen(false);
        setVaultReplaceOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setCommandPaletteOpen(false);
        setQuickOpen(false);
        setVaultReplaceOpen(false);
        setFormulaIndexOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setQuickCaptureOpen(!quickCaptureOpen);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        toggleFocusMode();
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        const idx = THEMES.findIndex((t) => t.id === themeId);
        const next = THEMES[(idx + 1) % THEMES.length];
        setTheme(next.id);
        showToast(`Theme → ${next.name}`);
      } else if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
        setQuickOpen(false);
        setVaultReplaceOpen(false);
        setFormulaIndexOpen(false);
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
    themeId,
    setCommandPaletteOpen,
    setCodexModalOpen,
    setShortcutsModalOpen,
    setQuickCaptureOpen,
    toggleFocusMode,
    setTheme,
    showToast,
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

  useEffect(() => {
    if (quickOpen) {
      setQuickQuery('');
      setQuickIdx(0);
      setTimeout(() => quickInputRef.current?.focus(), 20);
    }
  }, [quickOpen]);

  const vaultReplaceHits = useMemo(() => {
    if (!vaultFind) return [];
    const escaped = vaultFind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, vaultCase ? 'g' : 'gi');
    const hits: Array<{ id: string; title: string; folder: string; count: number }> = [];
    for (const n of notes) {
      const m = n.content.match(rx);
      if (m && m.length > 0) {
        hits.push({ id: n.id, title: n.title, folder: n.folder, count: m.length });
      }
    }
    return hits;
  }, [notes, vaultFind, vaultCase]);

  const quickNotes = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const filtered = notes.filter(
      (n) =>
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.folder.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
    // Active note last so top result is the fastest switch target
    return filtered.sort((a, b) => {
      if (a.id === activeNoteId) return 1;
      if (b.id === activeNoteId) return -1;
      return 0;
    });
  }, [notes, quickQuery, activeNoteId]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || notes[0] || null,
    [notes, activeNoteId]
  );

  const quickCalc = useMemo(() => evaluateQuickQuery(query), [query]);

  const allFormulaEntries = useMemo(
    () => (formulaIndexOpen ? extractVaultFormulaIndex(notes) : []),
    [formulaIndexOpen, notes]
  );

  const filteredFormulaEntries = useMemo(
    () => filterFormulaIndex(allFormulaEntries, formulaQuery, formulaFilter),
    [allFormulaEntries, formulaQuery, formulaFilter]
  );

  const commands = useMemo(() => {
    const runOnActive = (fn: (content: string) => { content: string; msg: string }) => {
      if (!activeNote) {
        showToast('No active note selected');
        return;
      }
      const res = fn(activeNote.content);
      updateNoteContent(activeNote.id, res.content);
      showToast(res.msg);
    };

    const setAmbient = (mode: AmbientMode, label: string) => {
      ambientAudio.setMode(mode);
      showToast(mode === 'off' ? 'Ambient focus audio stopped' : `Ambient audio → ${label}`);
    };

    const items: Array<{ label: string; group: string; run: () => void }> = [
      { label: 'New Note', group: 'Action', run: () => createNewNote() },
      {
        label: 'Duplicate Active Note',
        group: 'Action',
        run: () => {
          if (!activeNote) return;
          createNewNote(`${activeNote.title} (Copy)`, activeNote.folder, activeNote.content);
          showToast(`Duplicated "${activeNote.title}"`);
        },
      },
      { label: 'Open Obsidian Vault / Local Folder…', group: 'Vault', run: onOpenVault },
      { label: 'Export Current Note as Portable Interactive HTML', group: 'Share', run: onExportHtml },
      {
        label: 'Copy Active Note as Clean Plain Text',
        group: 'Share',
        run: () => {
          if (!activeNote) return;
          void navigator.clipboard?.writeText(stripMarkdownToPlainText(activeNote.content));
          showToast('Copied clean plain text to clipboard');
        },
      },
      { label: 'Open Knowledge Graph & Mind Map', group: 'View', run: () => setMode('graph') },
      { label: 'Open Lecture Audio Intelligence', group: 'View', run: () => setMode('audio') },
      { label: 'Start Active Practice & Flashcards', group: 'View', run: () => setMode('practice') },
      { label: 'Open Course & Exam Study Planner', group: 'View', run: () => setMode('planner') },
      { label: 'Open Appearance, AI & Vault Health Settings', group: 'View', run: () => setMode('settings') },
      { label: 'Toggle Zen / Distraction-Free Focus Mode (⌘⇧Z)', group: 'Focus', run: toggleFocusMode },
      {
        label: 'Open Vault Formula & Theorem Index (⌘⇧E)',
        group: 'STEM',
        run: () => setFormulaIndexOpen(true),
      },
      {
        label: 'Copy Vault Bibliography (.bib from DOIs, arXiv & [@keys])',
        group: 'STEM',
        run: () => {
          const refs = extractVaultCitations(notes);
          const bib = exportVaultBibtex(refs);
          void navigator.clipboard?.writeText(bib);
          showToast(
            refs.length > 0
              ? `Copied ${refs.length} BibTeX citation(s) to clipboard`
              : 'No DOIs, arXiv IDs, or [@keys] found in vault yet'
          );
        },
      },
      {
        label: 'Export Active Note as Jupyter Notebook (.ipynb)',
        group: 'Share',
        run: () => {
          if (!activeNote) return;
          const nb = JSON.stringify(markdownToIpynb(activeNote.title, activeNote.content), null, 2);
          if (window.mushin?.exportTextFile) {
            void window.mushin.exportTextFile(`${activeNote.title}.ipynb`, nb, 'Jupyter Notebook', 'ipynb');
          } else {
            void navigator.clipboard?.writeText(nb);
          }
          showToast(`Exported "${activeNote.title}.ipynb"`);
        },
      },
      {
        label: 'Export Active Note as Interactive Slide Deck (.html)',
        group: 'Share',
        run: () => {
          if (!activeNote) return;
          const html = buildSlideDeckHtml(activeNote.title, activeNote.content);
          if (window.mushin?.exportPortableHtml) {
            void window.mushin.exportPortableHtml(`${activeNote.title}-slides.html`, html);
          } else {
            void navigator.clipboard?.writeText(html);
          }
          showToast(`Exported "${activeNote.title}" slide deck`);
        },
      },
      {
        label: 'Export Active Note as IEEE Conference LaTeX (.tex)',
        group: 'Share',
        run: () => {
          if (!activeNote) return;
          const tex = buildAcademicLatexDocument({
            template: 'ieee',
            title: activeNote.title,
            markdown: activeNote.content,
          });
          if (window.mushin?.exportTextFile) {
            void window.mushin.exportTextFile(`${activeNote.title}-ieee.tex`, tex, 'LaTeX Paper', 'tex');
          } else {
            void navigator.clipboard?.writeText(tex);
          }
          showToast(`Exported IEEE LaTeX for "${activeNote.title}"`);
        },
      },
      {
        label: 'Generate Vault Concept Glossary Note',
        group: 'STEM',
        run: () => {
          const entries = extractConceptGlossary(notes);
          const md = formatGlossaryMarkdown(entries);
          createNewNote('Vault Concept Glossary', 'Study Guides', md);
          setMode('editor');
          showToast(`Compiled ${entries.length} glossary definitions`);
        },
      },
      {
        label: 'Copy Cross-Note LaTeX Symbol Table',
        group: 'STEM',
        run: () => {
          const syms = extractSymbolTable(notes);
          const md = [
            '| Symbol | Uses | Notes |',
            '| --- | --- | --- |',
            ...syms.slice(0, 30).map((s) => `| $${s.symbol}$ (\`${s.symbol}\`) | ${s.count} | ${s.notes.slice(0, 3).join(', ')} |`),
          ].join('\n');
          void navigator.clipboard?.writeText(md);
          showToast(`Copied ${syms.length} vault symbols as Markdown table`);
        },
      },
      {
        label: 'Compile Daily Lecture Digest Note',
        group: 'STEM',
        run: () => {
          const today = new Date().toISOString().slice(0, 10);
          const md = compileDailyLectureDigest(notes, today);
          createNewNote(`Daily Digest ${today}`, 'Study Guides', md);
          setMode('editor');
          showToast(`Created Daily Digest for ${today}`);
        },
      },
      {
        label: 'Copy Mushin Deep Link (mushin://open) for Active Note',
        group: 'Share',
        run: () => {
          if (!activeNote) return;
          const uri = buildMushinDeepLink(activeNote.title);
          void navigator.clipboard?.writeText(uri);
          showToast(`Copied deep link: ${uri}`);
        },
      },
      {
        label: 'Audit Active Theme WCAG Contrast Ratio',
        group: 'Appearance',
        run: () => {
          const curTheme = THEMES.find((t) => t.id === themeId) || THEMES[0];
          const res = computeWcagContrast(curTheme.tokens.fg, curTheme.tokens.bg);
          showToast(
            res
              ? `${curTheme.name}: ${res.ratio}:1 (${res.passAAA ? 'WCAG AAA ✓' : res.passAA ? 'WCAG AA ✓' : 'Low contrast'})`
              : 'Could not compute theme contrast'
          );
        },
      },
      {
        label: 'Show "Year in Research" Wrapped Summary',
        group: 'View',
        run: () => {
          const w = buildYearInResearchWrapped(notes, 0);
          showToast(
            `Wrapped: ${w.totalNotes} notes · ${w.totalWords} words · ${w.totalEquations} eqs · ${w.totalLabs} labs · Top: ${w.topDiscipline}`
          );
        },
      },
      { label: 'Show Keyboard Shortcuts Cheat Sheet (⌘/)', group: 'Help', run: () => setShortcutsModalOpen(true) },
      { label: 'Manage ChatGPT / Codex Subscription Auth', group: 'AI', run: () => setCodexModalOpen(true) },
      // Smart Text Transforms
      {
        label: 'Transform: Format Markdown Tables',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = formatMarkdownTables(c);
            return { content: r.content, msg: r.tablesFormatted > 0 ? `Formatted ${r.tablesFormatted} table(s)` : 'No markdown tables found' };
          }),
      },
      {
        label: 'Transform: Fix & Normalize LaTeX Delimiters',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = normalizeLatexDelimiters(c);
            return { content: r.content, msg: r.fixes > 0 ? `Normalized ${r.fixes} LaTeX delimiter(s)` : 'LaTeX delimiters already clean' };
          }),
      },
      {
        label: 'Transform: Polish Arrows & Math Typography (->, <=, !=)',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = polishTypography(c);
            return { content: r.content, msg: r.replacements > 0 ? `Polished ${r.replacements} typographic symbol(s)` : 'Typography already polished' };
          }),
      },
      {
        label: 'Transform: Clean Trailing Whitespace & Blank Lines',
        group: 'Clean',
        run: () => runOnActive((c) => ({ content: cleanupWhitespace(c), msg: 'Cleaned whitespace & blank lines' })),
      },
      {
        label: 'Transform: Sort Bullet Lists Alphabetically',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = sortBulletLists(c);
            return { content: r.content, msg: r.sortedBlocks > 0 ? `Sorted ${r.sortedBlocks} bullet list(s)` : 'No bullet lists to sort' };
          }),
      },
      {
        label: 'Transform: Deduplicate Repeated List Items',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = deduplicateListItems(c);
            return { content: r.content, msg: r.removed > 0 ? `Removed ${r.removed} duplicate item(s)` : 'No duplicate list items found' };
          }),
      },
      {
        label: 'Transform: Auto-Generate Table of Contents',
        group: 'Clean',
        run: () => runOnActive((c) => ({ content: generateTableOfContents(c), msg: 'Updated Table of Contents' })),
      },
      {
        label: 'Transform: Append Equation Appendix to Bottom',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = appendEquationAppendix(c);
            return { content: r.content, msg: r.count > 0 ? `Appended ${r.count} unique equation(s)` : 'No equations found in note' };
          }),
      },
      {
        label: 'Transform: Extract Open TODOs to Top Summary',
        group: 'Clean',
        run: () =>
          runOnActive((c) => {
            const r = extractOpenTodosSummary(c);
            return { content: r.content, msg: r.count > 0 ? `Extracted ${r.count} open action item(s)` : 'No open checkboxes found' };
          }),
      },
      {
        label: 'Transform: Convert Lists to Checklists (- [ ])',
        group: 'Clean',
        run: () => runOnActive((c) => ({ content: toggleListStyle(c, 'checklist'), msg: 'Converted lists to checklists' })),
      },
      {
        label: 'Transform: Convert Lists to Numbered (1. 2. 3.)',
        group: 'Clean',
        run: () => runOnActive((c) => ({ content: toggleListStyle(c, 'numbered'), msg: 'Converted lists to numbered' })),
      },
      // Ambient Focus Audio
      { label: 'Ambient Audio: Brown Noise (Deep Focus)', group: 'Audio', run: () => setAmbient('brown', 'Brown Noise') },
      { label: 'Ambient Audio: Rain on Glass', group: 'Audio', run: () => setAmbient('rain', 'Rain on Glass') },
      { label: 'Ambient Audio: 40 Hz Gamma Binaural Beats', group: 'Audio', run: () => setAmbient('binaural-gamma', '40 Hz Gamma') },
      { label: 'Ambient Audio: 14 Hz Beta Study Beats', group: 'Audio', run: () => setAmbient('binaural-beta', '14 Hz Beta') },
      { label: 'Ambient Audio: 10 Hz Alpha Calm Beats', group: 'Audio', run: () => setAmbient('binaural-alpha', '10 Hz Alpha') },
      { label: 'Ambient Audio: Stop Soundscape', group: 'Audio', run: () => setAmbient('off', 'Off') },
      // Notes
      ...notes.map((n) => ({
        label: `Open Note: ${n.title}`,
        group: n.folder,
        run: () => setActiveNote(n.id),
      })),
      // Themes
      ...THEMES.map((t) => ({
        label: `Theme → ${t.name}`,
        group: 'Theme',
        run: () => {
          setTheme(t.id);
          showToast(`Switched theme to ${t.name}`);
        },
      })),
      // LaTeX Snippets
      ...searchLatexSnippets(query.trim() ? query : '').map((s) => ({
        label: `Insert LaTeX: ${s.name}`,
        group: `LaTeX · ${s.category}`,
        run: () => {
          if (!activeNote) return;
          updateNoteContent(activeNote.id, `${activeNote.content.trimEnd()}\n\n${s.latex}\n`);
          showToast(`Inserted ${s.name}`);
        },
      })),
    ];

    if (!query.trim()) return items.slice(0, 14);
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    return items
      .filter((i) => {
        const hay = `${i.label} ${i.group}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 24);
  }, [
    query,
    notes,
    activeNote,
    themeId,
    createNewNote,
    onOpenVault,
    onExportHtml,
    setMode,
    setCodexModalOpen,
    setShortcutsModalOpen,
    setActiveNote,
    setTheme,
    toggleFocusMode,
    updateNoteContent,
    showToast,
  ]);

  return (
    <>
      {/* ⌘⇧H Full-Vault Global Find & Replace */}
      <AnimatePresence>
        {vaultReplaceOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setVaultReplaceOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.52)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => e.stopPropagation()}
              className="apple-glass w-full max-w-[520px] rounded-[14px] overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-soft)] text-[12px]">
                <span className="fw-510 text-[var(--fg)]">Global Find &amp; Replace Across Vault</span>
                <span className="kbd">⌘⇧H</span>
              </div>
              <div className="p-3.5 space-y-2.5 text-[12px]">
                <div className="flex items-center gap-2">
                  <input
                    value={vaultFind}
                    onChange={(e) => setVaultFind(e.target.value)}
                    placeholder="Find across all notes…"
                    className="flex-1 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setVaultCase((v) => !v)}
                    className={`h-8 px-2.5 rounded-[7px] border mono text-[11px] cursor-pointer ${
                      vaultCase
                        ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface-elevated)]'
                        : 'border-[var(--border)] text-[var(--muted)] bg-[var(--bg)]'
                    }`}
                  >
                    Aa
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={vaultReplace}
                    onChange={(e) => setVaultReplace(e.target.value)}
                    placeholder="Replace with…"
                    className="flex-1 h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    disabled={vaultReplaceHits.length === 0}
                    onClick={() => {
                      const escaped = vaultFind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                      const rx = new RegExp(escaped, vaultCase ? 'g' : 'gi');
                      let totalReplaced = 0;
                      for (const hit of vaultReplaceHits) {
                        const target = notes.find((n) => n.id === hit.id);
                        if (!target) continue;
                        totalReplaced += hit.count;
                        updateNoteContent(target.id, target.content.replace(rx, vaultReplace));
                      }
                      showToast(`Replaced ${totalReplaced} match(es) across ${vaultReplaceHits.length} note(s)`);
                      setVaultReplaceOpen(false);
                    }}
                    className="btn-tactile h-8 px-3 rounded-[7px] text-[11.5px] fw-510 disabled:opacity-40 cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Replace All ({vaultReplaceHits.reduce((a, h) => a + h.count, 0)})
                  </button>
                </div>

                {vaultFind && (
                  <div className="max-h-48 overflow-y-auto space-y-1 pt-1 border-t border-[var(--border-soft)]">
                    {vaultReplaceHits.length === 0 ? (
                      <div className="py-3 text-center text-[var(--muted)]">No matches across vault</div>
                    ) : (
                      vaultReplaceHits.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            setActiveNote(h.id);
                            setMode('editor');
                            setVaultReplaceOpen(false);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--surface-elevated)] flex items-center justify-between text-left cursor-pointer"
                        >
                          <span className="text-[var(--fg)] fw-510 truncate">{h.title}</span>
                          <span className="mono text-[10.5px] text-[var(--accent)] shrink-0">
                            {h.count} match{h.count === 1 ? '' : 'es'}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ⌘O Instant Quick Note Switcher */}
      <AnimatePresence>
        {quickOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={() => setQuickOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[13vh] px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.48)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="apple-glass w-full max-w-[480px] rounded-[14px] overflow-hidden shadow-2xl"
            >
              <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-[var(--border-soft)]">
                <Search className="w-4 h-4 text-[var(--muted)] shrink-0" />
                <input
                  ref={quickInputRef}
                  value={quickQuery}
                  onChange={(e) => {
                    setQuickQuery(e.target.value);
                    setQuickIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && quickNotes.length > 0) {
                      e.preventDefault();
                      setQuickIdx((i) => (i + 1) % quickNotes.length);
                    } else if (e.key === 'ArrowUp' && quickNotes.length > 0) {
                      e.preventDefault();
                      setQuickIdx((i) => (i - 1 + quickNotes.length) % quickNotes.length);
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      if (quickNotes.length > 0) {
                        const target = quickNotes[Math.min(quickIdx, quickNotes.length - 1)];
                        setActiveNote(target.id);
                        setMode('editor');
                        setQuickOpen(false);
                      } else if (quickQuery.trim()) {
                        createNewNote(quickQuery.trim(), activeNote?.folder || 'Inbox', `# ${quickQuery.trim()}\n\n`);
                        setMode('editor');
                        setQuickOpen(false);
                        showToast(`Created "${quickQuery.trim()}"`);
                      }
                    }
                  }}
                  placeholder="Switch to note or type a new title to create…"
                  className="w-full bg-transparent text-[13px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                />
                <span className="kbd">⌘O</span>
              </div>
              <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                {quickNotes.slice(0, 12).map((n, idx) => {
                  const selected = idx === Math.min(quickIdx, quickNotes.length - 1);
                  const words = n.content.trim() ? n.content.trim().split(/\s+/).length : 0;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onMouseEnter={() => setQuickIdx(idx)}
                      onClick={() => {
                        setActiveNote(n.id);
                        setMode('editor');
                        setQuickOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-[7px] flex items-center justify-between gap-2 text-[12.5px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--surface-elevated)' : 'transparent',
                        color: selected ? 'var(--fg)' : 'var(--fg-2)',
                      }}
                    >
                      <span className="truncate fw-510">{n.title}</span>
                      <span className="mono text-[10.5px] text-[var(--meta)] shrink-0">
                        {n.folder} · {words}w
                      </span>
                    </button>
                  );
                })}
                {quickNotes.length === 0 && quickQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      createNewNote(quickQuery.trim(), activeNote?.folder || 'Inbox', `# ${quickQuery.trim()}\n\n`);
                      setMode('editor');
                      setQuickOpen(false);
                      showToast(`Created "${quickQuery.trim()}"`);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-[7px] text-[12.5px] text-[var(--accent)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    + Create &amp; open “{quickQuery.trim()}” (Enter)
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ⌘K Command Palette + Instant Calculator */}
      <AnimatePresence>
        {commandPaletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setCommandPaletteOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.52)', backdropFilter: 'blur(4px)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[520px] shadow-2xl"
            >
              <div className="shell-inner overflow-hidden">
                <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-[var(--border-soft)]">
                  <Search className="w-4 h-4 text-[var(--muted)] shrink-0" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && quickCalc) {
                        e.preventDefault();
                        void navigator.clipboard?.writeText(quickCalc.insertText);
                        showToast(`Copied ${quickCalc.value}`);
                        setCommandPaletteOpen(false);
                      } else if (e.key === 'Enter' && commands.length > 0) {
                        e.preventDefault();
                        commands[0].run();
                        setCommandPaletteOpen(false);
                      }
                    }}
                    placeholder="Jump, calculate (= 2*pi*6371), convert (100 km to mi), elem Au, molar H2SO4…"
                    className="w-full bg-transparent text-[13px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                  />
                  <span className="kbd">ESC</span>
                </div>

                {/* Instant Calculator / Lookup Banner */}
                {quickCalc && (
                  <div className="mx-2 mt-2 p-2.5 rounded-[8px] border border-[var(--accent)]/40 bg-[var(--surface-elevated)] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.06em] text-[var(--accent)] fw-510">
                        <Calculator className="w-3 h-3" />
                        <span>{quickCalc.kind} · {quickCalc.label}</span>
                      </div>
                      <div className="mono text-[15px] text-[var(--fg)] fw-510 truncate mt-0.5">{quickCalc.value}</div>
                      {quickCalc.detail && (
                        <div className="text-[11px] text-[var(--muted)] truncate">{quickCalc.detail}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(quickCalc.insertText);
                          showToast(`Copied ${quickCalc.value}`);
                          setCommandPaletteOpen(false);
                        }}
                        className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--fg)] flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      {activeNote && (
                        <button
                          type="button"
                          onClick={() => {
                            updateNoteContent(activeNote.id, `${activeNote.content.trimEnd()}\n\n${quickCalc.insertText}\n`);
                            showToast(`Inserted into "${activeNote.title}"`);
                            setCommandPaletteOpen(false);
                          }}
                          className="btn-tactile px-2.5 py-1 rounded-[6px] text-[11px] fw-510 flex items-center gap-1 cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                        >
                          <CornerDownLeft className="w-3 h-3" /> Insert
                        </button>
                      )}
                    </div>
                  </div>
                )}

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
                  {commands.length === 0 && !quickCalc && (
                    <div className="py-6 text-center text-[12px] text-[var(--muted)]">
                      No matching commands · Try <span className="mono text-[var(--fg)]">= sqrt(144)</span>, <span className="mono text-[var(--fg)]">100 km to mi</span>, or <span className="mono text-[var(--fg)]">molar H2SO4</span>
                    </div>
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
              className="shell-outer w-full max-w-[520px] shadow-2xl"
            >
              <div className="flex items-center justify-between px-3 py-2 text-[12px]">
                <span className="fw-510 text-[var(--fg)]">Keyboard Shortcuts &amp; Command Palette Tips</span>
                <button
                  onClick={() => setShortcutsModalOpen(false)}
                  className="text-[var(--muted)] hover:text-[var(--fg)]"
                  aria-label="Close shortcuts"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="shell-inner p-3 max-h-[70vh] overflow-y-auto divide-y divide-[var(--border-soft)] text-[12px]">
                {[
                  ['Command Palette (d/dx, int, solve, dim, stats, truth)', '⌘K'],
                  ['Instant Quick Note Switcher (MRU / Create)', '⌘O'],
                  ['Live Wikilink Autocomplete & Create Note', '[['],
                  ['Accept Ambient Intent Copilot Suggestion', '⌘.'],
                  ['Live Lecture Mode (Timer + Finish & Polish)', '⌘⇧L'],
                  ['Insert Lecture Timestamp Bookmark', '⌘J'],
                  ['Flag Review Item / Exam Hint Callout', '⌘⇧Q / ⌘⇧B'],
                  ['Find & Replace inside Active Note / Entire Vault', '⌘F / ⌘⇧H'],
                  ['Toggle Codex AI & Inspector Drawer', '⌘L'],
                  ['AI Universal Math Interpreter', '⌘M'],
                  ['Accept Math / Chemistry Preview', 'Space / Tab'],
                  ['Switch Math Grouping (x²+4 ↔ x²⁺⁴)', '↑ / ↓'],
                  ['Insert Lab (/ode, /solve, /stats, /truth, /units, /quantum…)', '/'],
                  ['Insert Rich Block (/table, /checklist, /callout, /code)', '/'],
                  ['Paste Inline Screenshot into Note', '⌘V'],
                  ['Export Print-Ready PDF', '⌘P'],
                  ['Toggle Distraction-Free Zen Mode', '⌘⇧F / ⌘⇧Z'],
                  ['Cycle Aesthetic Theme (13 Themes)', '⌘⇧T'],
                  ['Quick Capture Fleeting Note', '⌘⇧N'],
                  ['Toggle Left Sidebar', '⌘\\'],
                  ['Close Active Tab / Switch Tabs 1–8', '⌘W / ⌘1–⌘8'],
                  ['Practice Flashcards: Flip / Again / Hard / Good / Easy', 'Space / 1–4'],
                  ['Open Vault Formula & Theorem Index', '⌘⇧E'],
                  ['Show Keyboard Shortcuts', '⌘/'],
                ].map(([label, keys]) => (
                  <div key={label} className="py-1.5 flex items-center justify-between gap-4">
                    <span className="text-[var(--fg-2)]">{label}</span>
                    <span className="kbd shrink-0">{keys}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cross-Vault Rendered Formula & Theorem Index (⌘⇧E) */}
      <AnimatePresence>
        {formulaIndexOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px] flex items-start justify-center pt-[8vh] px-4"
            onClick={() => setFormulaIndexOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="shell-outer w-full max-w-[740px] shadow-2xl"
            >
              <div className="px-4 py-3 flex items-center justify-between border-b border-[var(--border-soft)] gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-[13px] fw-510 text-[var(--fg)]">
                    Vault Formula &amp; Theorem Index
                  </span>
                  <span className="mono text-[11px] text-[var(--meta)]">
                    ({filteredFormulaEntries.length} / {allFormulaEntries.length})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={filteredFormulaEntries.length === 0}
                    onClick={() => {
                      const md = exportFormulaIndexMarkdown(filteredFormulaEntries);
                      createNewNote('Master Formula Sheet', 'Study Guides', md);
                      setMode('editor');
                      setFormulaIndexOpen(false);
                      showToast(`Created Master Formula Sheet (${filteredFormulaEntries.length} items)`);
                    }}
                    className="h-6 px-2.5 rounded-[5px] text-[11px] fw-510 disabled:opacity-40 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                  >
                    Create Study Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormulaIndexOpen(false)}
                    className="p-1 rounded hover:bg-[var(--surface)] text-[var(--muted)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="shell-inner p-3 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px] h-8 px-2.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg)]">
                    <Search className="w-3.5 h-3.5 text-[var(--meta)]" />
                    <input
                      autoFocus
                      type="text"
                      value={formulaQuery}
                      onChange={(e) => setFormulaQuery(e.target.value)}
                      placeholder="Filter equations, theorems, symbols, or note titles…"
                      className="flex-1 bg-transparent text-[12.5px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', 'All'],
                        ['equation', 'Equations'],
                        ['theorem', 'Theorems'],
                        ['exam', 'Exam Hints'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFormulaFilter(id)}
                        className={`h-7 px-2.5 rounded-[6px] text-[11px] cursor-pointer transition-colors ${
                          formulaFilter === id
                            ? 'bg-[var(--accent)] text-[var(--accent-on)] fw-510'
                            : 'bg-[var(--bg)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-[56vh] overflow-y-auto space-y-2 pr-1">
                  {filteredFormulaEntries.length === 0 ? (
                    <div className="py-10 text-center text-[12px] text-[var(--meta)]">
                      No matching equations, theorems, or exam hints found in your vault.
                    </div>
                  ) : (
                    filteredFormulaEntries.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[8px] border border-[var(--border-soft)] bg-[var(--bg)] p-3 space-y-2 hover:border-[var(--border)] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-soft)] mono uppercase text-[9.5px] text-[var(--muted)] shrink-0">
                              {item.kind}
                            </span>
                            <span className="fw-510 text-[var(--fg)] truncate">{item.noteTitle}</span>
                            <span className="text-[var(--meta)] truncate">· {item.section}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.latex && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard
                                    ?.writeText(`$$${item.latex}$$`)
                                    .then(() => showToast('Copied LaTeX equation'))
                                    .catch(() => {});
                                }}
                                className="px-2 py-0.5 rounded-[5px] border border-[var(--border-soft)] text-[10.5px] text-[var(--muted)] hover:text-[var(--fg)] flex items-center gap-1 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" /> LaTeX
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setActiveNote(item.noteId);
                                setMode('editor');
                                setFormulaIndexOpen(false);
                              }}
                              className="px-2 py-0.5 rounded-[5px] bg-[var(--surface)] border border-[var(--border-soft)] text-[10.5px] text-[var(--fg-2)] hover:text-[var(--fg)] cursor-pointer"
                            >
                              Open Note →
                            </button>
                          </div>
                        </div>

                        {item.kind === 'equation' && item.latex ? (
                          <div className="overflow-x-auto py-1 text-center">
                            <MathBlock latex={item.latex} display />
                          </div>
                        ) : (
                          <div className="text-[12px] space-y-0.5">
                            <div className="fw-510 text-[var(--fg)]">{item.title}</div>
                            {item.body && <div className="text-[var(--muted)]">{item.body}</div>}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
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
