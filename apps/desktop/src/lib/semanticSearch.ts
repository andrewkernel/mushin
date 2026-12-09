import type { NoteItem } from '../data/sampleVault';

export interface RelatedNoteMatch {
  noteId: string;
  title: string;
  folder: string;
  score: number; // 0..1 cosine similarity
  sharedTerms: string[];
}

export interface RagChunkMatch {
  noteId: string;
  noteTitle: string;
  folder: string;
  snippet: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'what', 'all', 'can', 'when', 'where',
  'which', 'their', 'there', 'about', 'into', 'than', 'then', 'them', 'these',
  'those', 'also', 'more', 'some', 'such', 'only', 'over', 'each', 'very',
  'just', 'like', 'using', 'used', 'note', 'notes', 'section', 'example',
]);

export function extractSemanticTokens(text: string): string[] {
  const tokens: string[] = [];
  // 1. Capture LaTeX commands (e.g. \sigma, \nabla, \int) as high-signal symbolic tokens
  const latexCmds = text.match(/\\[a-zA-Z]{2,}/g) || [];
  for (const cmd of latexCmds) {
    tokens.push(`tex:${cmd.toLowerCase()}`);
  }
  // 2. Capture alphanumeric STEM words
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
  tokens.push(...words);
  return tokens;
}

function buildTfVector(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  const total = Math.max(1, tokens.length);
  const tf = new Map<string, number>();
  for (const [term, cnt] of counts.entries()) {
    tf.set(term, cnt / total);
  }
  return tf;
}

function cosineSimilarity(
  a: Map<string, number>,
  b: Map<string, number>,
  idf: Map<string, number>
): { score: number; shared: string[] } {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const sharedScores: Array<[string, number]> = [];

  for (const [term, tfA] of a.entries()) {
    const wA = tfA * (idf.get(term) || 1);
    normA += wA * wA;
    const tfB = b.get(term);
    if (tfB !== undefined) {
      const wB = tfB * (idf.get(term) || 1);
      const contrib = wA * wB;
      dot += contrib;
      sharedScores.push([term.replace(/^tex:/, ''), contrib]);
    }
  }
  for (const [term, tfB] of b.entries()) {
    const wB = tfB * (idf.get(term) || 1);
    normB += wB * wB;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  const score = denom > 1e-12 ? dot / denom : 0;
  const shared = sharedScores
    .sort((x, y) => y[1] - x[1])
    .slice(0, 4)
    .map(([t]) => t);

  return { score, shared };
}

/**
 * Finds semantically & symbolically related notes in the vault without requiring explicit [[wikilinks]].
 */
export function findRelatedNotes(
  targetNote: Pick<NoteItem, 'id' | 'title' | 'folder' | 'content'>,
  allNotes: Array<Pick<NoteItem, 'id' | 'title' | 'folder' | 'content'>>,
  limit = 4
): RelatedNoteMatch[] {
  if (allNotes.length <= 1) return [];

  const docFreq = new Map<string, number>();
  const vectors = new Map<string, Map<string, number>>();

  for (const n of allNotes) {
    const tokens = extractSemanticTokens(`${n.title} ${n.title} ${n.content}`);
    const tf = buildTfVector(tokens);
    vectors.set(n.id, tf);
    for (const term of tf.keys()) {
      docFreq.set(term, (docFreq.get(term) || 0) + 1);
    }
  }

  const N = allNotes.length;
  const idf = new Map<string, number>();
  for (const [term, df] of docFreq.entries()) {
    idf.set(term, Math.log((N + 1) / (df + 1)) + 1);
  }

  const targetVec = vectors.get(targetNote.id);
  if (!targetVec) return [];

  const matches: RelatedNoteMatch[] = [];
  for (const n of allNotes) {
    if (n.id === targetNote.id) continue;
    const vec = vectors.get(n.id);
    if (!vec) continue;
    const { score, shared } = cosineSimilarity(targetVec, vec, idf);
    if (score > 0.04 && shared.length > 0) {
      matches.push({
        noteId: n.id,
        title: n.title,
        folder: n.folder,
        score,
        sharedTerms: shared,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Retrieves top-K relevant cross-note paragraph chunks for local RAG grounding in ⌘L chat.
 */
export function retrieveVaultRagChunks(
  query: string,
  allNotes: Array<Pick<NoteItem, 'id' | 'title' | 'folder' | 'content'>>,
  excludeNoteId?: string,
  limit = 2
): RagChunkMatch[] {
  const qTokens = extractSemanticTokens(query);
  if (qTokens.length === 0) return [];
  const qVec = buildTfVector(qTokens);

  const chunks: Array<{ noteId: string; noteTitle: string; folder: string; text: string; tf: Map<string, number> }> = [];
  const docFreq = new Map<string, number>();

  for (const n of allNotes) {
    if (n.id === excludeNoteId) continue;
    const blocks = n.content
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter((b) => b.length >= 40 && !b.startsWith(':::artifact'));
    for (const block of blocks) {
      const tf = buildTfVector(extractSemanticTokens(`${n.title} ${block}`));
      chunks.push({ noteId: n.id, noteTitle: n.title, folder: n.folder, text: block, tf });
      for (const term of tf.keys()) {
        docFreq.set(term, (docFreq.get(term) || 0) + 1);
      }
    }
  }

  if (chunks.length === 0) return [];
  const idf = new Map<string, number>();
  for (const [term, df] of docFreq.entries()) {
    idf.set(term, Math.log((chunks.length + 1) / (df + 1)) + 1);
  }

  const scored: RagChunkMatch[] = [];
  for (const ch of chunks) {
    const { score } = cosineSimilarity(qVec, ch.tf, idf);
    if (score > 0.08) {
      scored.push({
        noteId: ch.noteId,
        noteTitle: ch.noteTitle,
        folder: ch.folder,
        snippet: ch.text.slice(0, 320),
        score,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
