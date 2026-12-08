import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { IpcMain } from 'electron';
import {
  buildBm25Index,
  buildVaultGraph,
  extractNoteMetadata,
  extractSnippet,
  searchBm25Index,
  tokenizeText,
  type IndexableNote,
  type NoteExtractedMetadata,
  type SerializedBm25Index,
  type VaultGraphData,
  type VaultSearchHit,
} from '../src/lib/vaultGraph';

export type IndexEngine = 'sqlite-fts5' | 'bm25-json';

export interface IndexedCollectionResult {
  count: number;
  elapsedMs: number;
  graph: VaultGraphData;
  bm25: SerializedBm25Index;
  metadataById: Record<string, NoteExtractedMetadata>;
  search: (query: string, limit?: number, folderFilter?: string) => VaultSearchHit[];
}

export type RebuildIndexInput =
  | string
  | IndexableNote[]
  | {
      folderPath?: string;
      notes?: IndexableNote[];
    };

export interface RebuildIndexResult {
  ok: boolean;
  count: number;
  elapsedMs: number;
  engine: IndexEngine;
  indexPath: string | null;
  graph: VaultGraphData;
}

export type SearchIndexInput =
  | string
  | {
      query: string;
      limit?: number;
      folder?: string;
    };

export interface SearchIndexResult {
  hits: VaultSearchHit[];
  elapsedMs: number;
  engine: IndexEngine;
  totalIndexed: number;
}

// ─── Dynamic node:sqlite FTS5 Probe (Zero Native npm Dependencies) ──────────

interface SqliteStatement {
  run: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

type DatabaseSyncCtor = new (location: string) => SqliteDatabase;

let cachedSqliteCtor: DatabaseSyncCtor | null | undefined;

function getSqliteDatabaseSync(): DatabaseSyncCtor | null {
  if (cachedSqliteCtor !== undefined) return cachedSqliteCtor;
  try {
    // Indirect specifier prevents esbuild from trying to bundle node:sqlite
    const specifier = ['node', 'sqlite'].join(':');
    const req = typeof require === 'function' ? require : createRequire(path.join(process.cwd(), 'package.json'));
    const mod = req(specifier) as { DatabaseSync?: DatabaseSyncCtor } | undefined;
    if (!mod?.DatabaseSync) {
      cachedSqliteCtor = null;
      return null;
    }
    const probe = new mod.DatabaseSync(':memory:');
    probe.exec('CREATE VIRTUAL TABLE _fts5_probe USING fts5(title, body);');
    probe.close();
    cachedSqliteCtor = mod.DatabaseSync;
    return cachedSqliteCtor;
  } catch {
    cachedSqliteCtor = null;
    return null;
  }
}

// ─── Pure Helper: Index Any Collection of Notes ─────────────────────────────

export function indexNotesCollection(notes: IndexableNote[]): IndexedCollectionResult {
  const startedAt = performance.now();
  const safeNotes = Array.isArray(notes) ? notes : [];

  const metadataById: Record<string, NoteExtractedMetadata> = {};
  for (const note of safeNotes) {
    metadataById[note.id] = extractNoteMetadata(note);
  }

  const graph = buildVaultGraph(safeNotes);
  const bm25 = buildBm25Index(safeNotes);
  const elapsedMs = Number((performance.now() - startedAt).toFixed(2));

  return {
    count: safeNotes.length,
    elapsedMs,
    graph,
    bm25,
    metadataById,
    search: (query: string, limit = 12, folderFilter?: string) =>
      searchBm25Index(bm25, query, limit, folderFilter),
  };
}

// ─── Recursive Local Markdown Vault Scanner ─────────────────────────────────

async function scanMarkdownFolder(
  rootDir: string,
  relDir = '',
  depth = 0,
  acc: IndexableNote[] = []
): Promise<IndexableNote[]> {
  if (depth > 5 || acc.length >= 400) return acc;

  let entries: fsSync.Dirent[];
  try {
    entries = await fs.readdir(path.join(rootDir, relDir), { withFileTypes: true });
  } catch {
    return acc;
  }

  for (const entry of entries) {
    if (acc.length >= 400) break;
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') {
      continue;
    }
    const fullPath = path.join(rootDir, relDir, entry.name);
    if (entry.isDirectory()) {
      await scanMarkdownFolder(rootDir, path.join(relDir, entry.name), depth + 1, acc);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      try {
        const content = await fs.readFile(fullPath, 'utf8');
        acc.push({
          id: fullPath,
          title: entry.name.replace(/\.md$/i, ''),
          folder: relDir || 'Vault Root',
          filePath: fullPath,
          content,
        });
      } catch {
        // Skip unreadable files cleanly
      }
    }
  }

  return acc;
}

// ─── Active Vault Index Runtime State ───────────────────────────────────────

class LocalVaultIndexEngine {
  private sqliteDb: SqliteDatabase | null = null;
  private engine: IndexEngine = 'bm25-json';
  private bm25Index: SerializedBm25Index | null = null;
  private graph: VaultGraphData = { nodes: [], edges: [], clusters: [] };
  private totalIndexed = 0;

  private closeSqlite() {
    if (this.sqliteDb) {
      try {
        this.sqliteDb.close();
      } catch {
        // ignore
      }
      this.sqliteDb = null;
    }
  }

  async rebuild(input: RebuildIndexInput): Promise<RebuildIndexResult> {
    const startedAt = performance.now();

    let folderPath: string | null = null;
    let notes: IndexableNote[] = [];

    if (typeof input === 'string') {
      folderPath = input;
      notes = await scanMarkdownFolder(input);
    } else if (Array.isArray(input)) {
      notes = input;
    } else if (input && typeof input === 'object') {
      folderPath = input.folderPath || null;
      if (Array.isArray(input.notes) && input.notes.length > 0) {
        notes = input.notes;
      } else if (folderPath) {
        notes = await scanMarkdownFolder(folderPath);
      }
    }

    const pure = indexNotesCollection(notes);
    this.bm25Index = pure.bm25;
    this.graph = pure.graph;
    this.totalIndexed = pure.count;

    // Resolve `.workspace` storage directory (vault-local when folderPath provided, else ~/.mushin/.workspace)
    let workspaceDir: string | null = null;
    try {
      const baseDir = folderPath && fsSync.existsSync(folderPath)
        ? path.join(folderPath, '.workspace')
        : path.join(os.homedir(), '.mushin', '.workspace');
      await fs.mkdir(baseDir, { recursive: true });
      workspaceDir = baseDir;
    } catch {
      workspaceDir = null;
    }

    // Attempt native built-in node:sqlite FTS5 first, cleanly falling back to BM25 + index.json
    this.closeSqlite();
    let indexPath: string | null = null;
    const DatabaseSync = getSqliteDatabaseSync();

    if (DatabaseSync) {
      try {
        const dbLocation = workspaceDir ? path.join(workspaceDir, 'index.sqlite') : ':memory:';
        const db = new DatabaseSync(dbLocation);
        db.exec(`
          PRAGMA journal_mode = WAL;
          PRAGMA synchronous = NORMAL;
          DROP TABLE IF EXISTS notes_fts;
          DROP TABLE IF EXISTS notes_meta;
          CREATE TABLE notes_meta (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            folder TEXT NOT NULL,
            formula_preview TEXT NOT NULL,
            content TEXT NOT NULL
          );
          CREATE VIRTUAL TABLE notes_fts USING fts5(
            id UNINDEXED,
            title,
            folder,
            headings,
            formulas,
            body,
            tokenize='porter unicode61'
          );
        `);

        const insertMeta = db.prepare(
          'INSERT INTO notes_meta (id, title, folder, formula_preview, content) VALUES (?, ?, ?, ?, ?)'
        );
        const insertFts = db.prepare(
          'INSERT INTO notes_fts (id, title, folder, headings, formulas, body) VALUES (?, ?, ?, ?, ?, ?)'
        );

        db.exec('BEGIN;');
        for (const doc of pure.bm25.docs) {
          insertMeta.run(doc.id, doc.title, doc.folder, doc.formulaPreview, doc.content);
          insertFts.run(
            doc.id,
            doc.title,
            doc.folder,
            doc.headingsText,
            doc.formulasText,
            doc.content
          );
        }
        db.exec('COMMIT;');

        this.sqliteDb = db;
        this.engine = 'sqlite-fts5';
        indexPath = dbLocation === ':memory:' ? null : dbLocation;
      } catch {
        this.closeSqlite();
        this.engine = 'bm25-json';
      }
    } else {
      this.engine = 'bm25-json';
    }

    // Persist lightweight `.workspace/index.json` (used as durable fallback & graph cache)
    if (workspaceDir) {
      try {
        const jsonPath = path.join(workspaceDir, 'index.json');
        const payload = {
          version: 1,
          engine: this.engine,
          builtAt: Date.now(),
          count: pure.count,
          graph: pure.graph,
          bm25: pure.bm25,
        };
        await fs.writeFile(jsonPath, JSON.stringify(payload), 'utf8');
        if (!indexPath) indexPath = jsonPath;
      } catch {
        // Non-fatal if vault folder is read-only
      }
    }

    const elapsedMs = Number((performance.now() - startedAt).toFixed(2));
    return {
      ok: true,
      count: pure.count,
      elapsedMs,
      engine: this.engine,
      indexPath,
      graph: pure.graph,
    };
  }

  private buildFtsQuery(rawQuery: string, operator: 'AND' | 'OR'): string | null {
    const tokens = tokenizeText(rawQuery)
      .map((t) => t.replace(/[^a-z0-9_]/g, ''))
      .filter((t) => t.length >= 2);
    if (tokens.length === 0) return null;
    const unique = Array.from(new Set(tokens)).slice(0, 8);
    return unique.map((t) => `"${t}"*`).join(` ${operator} `);
  }

  search(input: SearchIndexInput, maybeOptions?: { limit?: number; folder?: string }): SearchIndexResult {
    const startedAt = performance.now();
    const query = typeof input === 'string' ? input : input?.query || '';
    const limit = typeof input === 'string' ? maybeOptions?.limit ?? 12 : input?.limit ?? 12;
    const folderFilter = typeof input === 'string' ? maybeOptions?.folder : input?.folder;

    const trimmed = query.trim();

    if (!this.bm25Index) {
      return {
        hits: [],
        elapsedMs: Number((performance.now() - startedAt).toFixed(2)),
        engine: this.engine,
        totalIndexed: 0,
      };
    }

    // Fast path for empty query
    if (!trimmed) {
      const hits = searchBm25Index(this.bm25Index, '', limit, folderFilter);
      return {
        hits,
        elapsedMs: Number((performance.now() - startedAt).toFixed(2)),
        engine: this.engine,
        totalIndexed: this.totalIndexed,
      };
    }

    // Try SQLite FTS5 first when active
    if (this.sqliteDb && this.engine === 'sqlite-fts5') {
      const ftsHits = this.runSqliteFtsSearch(trimmed, limit, folderFilter);
      if (ftsHits.length > 0) {
        return {
          hits: ftsHits,
          elapsedMs: Number((performance.now() - startedAt).toFixed(2)),
          engine: 'sqlite-fts5',
          totalIndexed: this.totalIndexed,
        };
      }
    }

    // Ultra-fast BM25 + substring/formula fallback (handles LaTeX symbols & partial tokens too)
    const hits = searchBm25Index(this.bm25Index, trimmed, limit, folderFilter);
    return {
      hits,
      elapsedMs: Number((performance.now() - startedAt).toFixed(2)),
      engine: this.engine,
      totalIndexed: this.totalIndexed,
    };
  }

  private runSqliteFtsSearch(query: string, limit: number, folderFilter?: string): VaultSearchHit[] {
    if (!this.sqliteDb) return [];
    const terms = Array.from(new Set(tokenizeText(query)));

    const runQuery = (ftsExpr: string): VaultSearchHit[] => {
      if (!this.sqliteDb) return [];
      const sql = folderFilter
        ? `
          SELECT
            notes_fts.id AS id,
            notes_meta.title AS title,
            notes_meta.folder AS folder,
            notes_meta.formula_preview AS formula_preview,
            notes_meta.content AS content,
            snippet(notes_fts, 5, '', '', '…', 20) AS fts_snippet,
            bm25(notes_fts, 0.0, 4.0, 1.5, 2.5, 2.0, 1.0) AS rank
          FROM notes_fts
          JOIN notes_meta ON notes_meta.id = notes_fts.id
          WHERE notes_fts MATCH ? AND lower(notes_meta.folder) = lower(?)
          ORDER BY rank ASC
          LIMIT ?
        `
        : `
          SELECT
            notes_fts.id AS id,
            notes_meta.title AS title,
            notes_meta.folder AS folder,
            notes_meta.formula_preview AS formula_preview,
            notes_meta.content AS content,
            snippet(notes_fts, 5, '', '', '…', 20) AS fts_snippet,
            bm25(notes_fts, 0.0, 4.0, 1.5, 2.5, 2.0, 1.0) AS rank
          FROM notes_fts
          JOIN notes_meta ON notes_meta.id = notes_fts.id
          WHERE notes_fts MATCH ?
          ORDER BY rank ASC
          LIMIT ?
        `;

      const stmt = this.sqliteDb.prepare(sql);
      const rows = folderFilter
        ? stmt.all(ftsExpr, folderFilter, limit)
        : stmt.all(ftsExpr, limit);

      return rows.map((row) => {
        const id = String(row.id || '');
        const content = String(row.content || '');
        const rawSnippet = String(row.fts_snippet || '')
          .replace(/^#+\s*/gm, '')
          .replace(/\*\*/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        const rank = typeof row.rank === 'number' ? row.rank : 0;
        const score = Number(Math.max(0.1, -rank + 1).toFixed(3));
        const formulaPreview = String(row.formula_preview || '') || undefined;
        return {
          id,
          noteId: id,
          title: String(row.title || ''),
          folder: String(row.folder || ''),
          score,
          snippet: rawSnippet || extractSnippet(content, terms, query),
          matchedTerms: terms,
          formulaPreview,
        };
      });
    };

    try {
      const andExpr = this.buildFtsQuery(query, 'AND');
      if (andExpr) {
        const strictHits = runQuery(andExpr);
        if (strictHits.length > 0) return strictHits;
      }
      const orExpr = this.buildFtsQuery(query, 'OR');
      if (orExpr && orExpr !== andExpr) {
        return runQuery(orExpr);
      }
    } catch {
      // Fall back cleanly to BM25 in-memory index
    }
    return [];
  }

  getGraph(): VaultGraphData {
    return this.graph;
  }
}

const singletonIndex = new LocalVaultIndexEngine();

export function registerVaultIndexIpc(ipcMain: IpcMain): void {
  ipcMain.handle('index:rebuild', async (_evt, payload: RebuildIndexInput) => {
    return singletonIndex.rebuild(payload);
  });

  ipcMain.handle(
    'index:search',
    async (_evt, payload: SearchIndexInput, options?: { limit?: number; folder?: string }) => {
      return singletonIndex.search(payload, options);
    }
  );
}
