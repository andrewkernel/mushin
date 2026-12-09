import type { IpcMain } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import { execFile } from 'node:child_process';

export interface TranscriptSegment {
  time: string;
  speaker: string;
  text: string;
}

export interface SaveRecordingPayload {
  id?: string;
  title: string;
  durationSec: number;
  mimeType: string;
  originalBase64: string;
  enhancedBase64?: string;
  enhancedMimeType?: string;
  transcript?: TranscriptSegment[];
}

export interface SavedRecordingMeta {
  id: string;
  title: string;
  createdAt: string;
  durationSec: number;
  mimeType: string;
  originalPath: string;
  enhancedPath?: string;
  enhancedMimeType?: string;
  sizeBytes: number;
  transcript?: TranscriptSegment[];
}

export interface SaveRecordingResult {
  ok: boolean;
  recording?: SavedRecordingMeta;
  error?: string;
}

export interface ListRecordingsResult {
  ok: boolean;
  recordings: SavedRecordingMeta[];
  storageDir: string;
  error?: string;
}

export interface ReadRecordingPayload {
  id: string;
  variant?: 'original' | 'enhanced';
}

export interface ReadRecordingResult {
  ok: boolean;
  base64?: string;
  mimeType?: string;
  filePath?: string;
  error?: string;
}

export interface TranscribePayload {
  recordingId?: string;
  filePath?: string;
  preferEnhanced?: boolean;
  language?: string;
}

export interface TranscribeResult {
  ok: boolean;
  available: boolean;
  engine: 'whisper-cli' | 'whisper-cpp' | 'whisper' | null;
  segments: TranscriptSegment[];
  reason?: string;
  installHint?: string;
  elapsedMs?: number;
}

const RECORDINGS_ROOT = path.join(os.homedir(), '.mushin', 'recordings');
const ORIGINAL_DIR = path.join(RECORDINGS_ROOT, 'original');
const ENHANCED_DIR = path.join(RECORDINGS_ROOT, 'enhanced');
const MANIFEST_PATH = path.join(RECORDINGS_ROOT, 'recordings.json');

function sanitizeId(raw?: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || `rec-${Date.now()}`;
}

function extFromMime(mimeType: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('wav')) return '.wav';
  if (lower.includes('ogg')) return '.ogg';
  if (lower.includes('mp4') || lower.includes('m4a')) return '.m4a';
  if (lower.includes('mpeg') || lower.includes('mp3')) return '.mp3';
  return '.webm';
}

function mimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.wav') return 'audio/wav';
  if (ext === '.ogg') return 'audio/ogg';
  if (ext === '.m4a' || ext === '.mp4') return 'audio/mp4';
  if (ext === '.mp3') return 'audio/mpeg';
  return 'audio/webm';
}

function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

async function ensureStorageDirs(): Promise<void> {
  await fs.mkdir(ORIGINAL_DIR, { recursive: true });
  await fs.mkdir(ENHANCED_DIR, { recursive: true });
}

async function readManifest(): Promise<SavedRecordingMeta[]> {
  try {
    const raw = await fs.readFile(MANIFEST_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as SavedRecordingMeta[];
    }
    return [];
  } catch {
    return [];
  }
}

async function writeManifest(items: SavedRecordingMeta[]): Promise<void> {
  await ensureStorageDirs();
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(items, null, 2), 'utf8');
}

function execFileAsync(
  bin: string,
  args: string[],
  timeoutMs = 120000
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const numericCode = typeof err.code === 'number' ? err.code : 1;
        resolve({ code: numericCode, stdout: stdout || '', stderr: stderr || err.message });
        return;
      }
      resolve({ code: 0, stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

async function findExecutable(names: string[]): Promise<{ name: string; path: string } | null> {
  const searchDirs = [
    '/opt/homebrew/bin',
    '/usr/local/bin',
    path.join(os.homedir(), '.local', 'bin'),
    path.join(os.homedir(), 'bin'),
    '/usr/bin',
  ];

  for (const name of names) {
    for (const dir of searchDirs) {
      const candidate = path.join(dir, name);
      if (fsSync.existsSync(candidate)) {
        return { name, path: candidate };
      }
    }

    const whichCmd = process.platform === 'win32' ? 'where' : 'which';
    const res = await execFileAsync(whichCmd, [name], 3000);
    if (res.code === 0 && res.stdout.trim()) {
      const firstLine = res.stdout.trim().split(/\r?\n/)[0].trim();
      if (firstLine) {
        return { name, path: firstLine };
      }
    }
  }
  return null;
}

async function findWhisperCppModel(): Promise<string | null> {
  const envModel = process.env.WHISPER_MODEL_PATH || process.env.MUSHIN_WHISPER_MODEL;
  if (envModel && fsSync.existsSync(envModel)) {
    return envModel;
  }

  const candidateDirs = [
    path.join(os.homedir(), '.mushin', 'models'),
    path.join(os.homedir(), '.cache', 'whisper'),
    path.join(os.homedir(), 'models'),
    '/opt/homebrew/share/whisper-cpp',
    '/usr/local/share/whisper-cpp',
  ];

  const preferredOrder = [
    'ggml-base.en.bin',
    'ggml-base.bin',
    'ggml-small.en.bin',
    'ggml-small.bin',
    'ggml-tiny.en.bin',
    'ggml-tiny.bin',
    'ggml-medium.en.bin',
  ];

  for (const dir of candidateDirs) {
    if (!fsSync.existsSync(dir)) continue;
    for (const modelName of preferredOrder) {
      const p = path.join(dir, modelName);
      if (fsSync.existsSync(p)) return p;
    }
    try {
      const files = await fs.readdir(dir);
      const anyGgml = files.find((f) => f.startsWith('ggml-') && f.endsWith('.bin'));
      if (anyGgml) return path.join(dir, anyGgml);
    } catch {
      // ignore unreadable dirs
    }
  }

  return null;
}

function parseTimestampClock(clock: string): number {
  const parts = clock.trim().split(':');
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + parseFloat(parts[2]);
  }
  if (parts.length === 2) {
    return Number(parts[0]) * 60 + parseFloat(parts[1]);
  }
  return parseFloat(clock) || 0;
}

function parseWhisperStdoutSegments(output: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const lineRegex = /^\[\s*(\d{2}:\d{2}:\d{2}(?:\.\d+)?)\s*-->\s*\d{2}:\d{2}:\d{2}(?:\.\d+)?\s*\]\s*(.+)$/;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.match(lineRegex);
    if (match) {
      const startSec = parseTimestampClock(match[1]);
      const text = match[2].trim();
      if (text) {
        segments.push({
          time: formatTimestamp(startSec),
          speaker: 'Speaker 1',
          text,
        });
      }
    }
  }
  return segments;
}

async function ensureWavForWhisperCpp(audioPath: string): Promise<{ wavPath: string; cleanup: boolean; error?: string }> {
  if (path.extname(audioPath).toLowerCase() === '.wav') {
    return { wavPath: audioPath, cleanup: false };
  }

  const ffmpeg = await findExecutable(['ffmpeg']);
  if (!ffmpeg) {
    return {
      wavPath: audioPath,
      cleanup: false,
      error:
        'Audio file is not WAV and ffmpeg was not found. Re-save with Enhanced WAV enabled or install ffmpeg (`brew install ffmpeg`).',
    };
  }

  const tmpWav = path.join(os.tmpdir(), `mushin-whisper-${Date.now()}.wav`);
  const conv = await execFileAsync(
    ffmpeg.path,
    ['-y', '-i', audioPath, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', tmpWav],
    60000
  );
  if (conv.code !== 0 || !fsSync.existsSync(tmpWav)) {
    return {
      wavPath: audioPath,
      cleanup: false,
      error: `Failed to convert audio to 16kHz WAV via ffmpeg: ${conv.stderr.slice(0, 200)}`,
    };
  }

  return { wavPath: tmpWav, cleanup: true };
}

export function registerAudioIpc(ipcMain: IpcMain): void {
  ipcMain.handle('audio:save-recording', async (_evt, payload: SaveRecordingPayload): Promise<SaveRecordingResult> => {
    try {
      if (!payload || !payload.originalBase64) {
        return { ok: false, error: 'Missing audio payload.' };
      }

      await ensureStorageDirs();

      const id = sanitizeId(payload.id);
      const origExt = extFromMime(payload.mimeType);
      const originalPath = path.join(ORIGINAL_DIR, `${id}${origExt}`);
      const originalBuf = Buffer.from(payload.originalBase64, 'base64');
      await fs.writeFile(originalPath, originalBuf);

      let enhancedPath: string | undefined;
      let enhancedMimeType: string | undefined;
      if (payload.enhancedBase64) {
        enhancedMimeType = payload.enhancedMimeType || 'audio/wav';
        const enhExt = extFromMime(enhancedMimeType);
        enhancedPath = path.join(ENHANCED_DIR, `${id}${enhExt}`);
        const enhancedBuf = Buffer.from(payload.enhancedBase64, 'base64');
        await fs.writeFile(enhancedPath, enhancedBuf);
      }

      const meta: SavedRecordingMeta = {
        id,
        title: (payload.title || '').trim() || `Lecture Recording ${new Date().toLocaleTimeString()}`,
        createdAt: new Date().toISOString(),
        durationSec: Math.max(0, Math.round(payload.durationSec || 0)),
        mimeType: payload.mimeType || mimeFromExt(originalPath),
        originalPath,
        enhancedPath,
        enhancedMimeType,
        sizeBytes: originalBuf.byteLength,
        transcript: payload.transcript,
      };

      const existing = await readManifest();
      const filtered = existing.filter((item) => item.id !== id);
      filtered.unshift(meta);
      await writeManifest(filtered);

      return { ok: true, recording: meta };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save recording.',
      };
    }
  });

  ipcMain.handle('audio:list-recordings', async (): Promise<ListRecordingsResult> => {
    try {
      await ensureStorageDirs();
      const manifest = await readManifest();
      const valid: SavedRecordingMeta[] = [];
      const seenIds = new Set<string>();

      for (const item of manifest) {
        if (item.originalPath && fsSync.existsSync(item.originalPath)) {
          const hasEnhanced = Boolean(item.enhancedPath && fsSync.existsSync(item.enhancedPath));
          valid.push({
            ...item,
            enhancedPath: hasEnhanced ? item.enhancedPath : undefined,
          });
          seenIds.add(item.id);
        }
      }

      // Discover any unindexed audio files in ~/.mushin/recordings/original/
      const entries = await fs.readdir(ORIGINAL_DIR, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!['.webm', '.wav', '.m4a', '.ogg', '.mp3'].includes(ext)) continue;
        const id = path.basename(entry.name, ext);
        if (seenIds.has(id)) continue;

        const origPath = path.join(ORIGINAL_DIR, entry.name);
        const stat = await fs.stat(origPath);
        const enhWav = path.join(ENHANCED_DIR, `${id}.wav`);
        const enhSame = path.join(ENHANCED_DIR, entry.name);
        const foundEnh = fsSync.existsSync(enhWav)
          ? enhWav
          : fsSync.existsSync(enhSame)
            ? enhSame
            : undefined;

        valid.push({
          id,
          title: id.replace(/[-_]+/g, ' '),
          createdAt: stat.mtime.toISOString(),
          durationSec: 0,
          mimeType: mimeFromExt(origPath),
          originalPath: origPath,
          enhancedPath: foundEnh,
          enhancedMimeType: foundEnh ? mimeFromExt(foundEnh) : undefined,
          sizeBytes: stat.size,
        });
      }

      valid.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return { ok: true, recordings: valid, storageDir: RECORDINGS_ROOT };
    } catch (err) {
      return {
        ok: false,
        recordings: [],
        storageDir: RECORDINGS_ROOT,
        error: err instanceof Error ? err.message : 'Failed to list recordings.',
      };
    }
  });

  ipcMain.handle('audio:read-recording', async (_evt, payload: ReadRecordingPayload): Promise<ReadRecordingResult> => {
    try {
      const id = sanitizeId(payload?.id);
      const variant = payload?.variant === 'enhanced' ? 'enhanced' : 'original';
      const manifest = await readManifest();
      const rec = manifest.find((r) => r.id === id);

      let targetPath: string | undefined;
      let mimeType: string | undefined;
      if (rec) {
        if (variant === 'enhanced' && rec.enhancedPath && fsSync.existsSync(rec.enhancedPath)) {
          targetPath = rec.enhancedPath;
          mimeType = rec.enhancedMimeType || mimeFromExt(rec.enhancedPath);
        } else if (rec.originalPath && fsSync.existsSync(rec.originalPath)) {
          targetPath = rec.originalPath;
          mimeType = rec.mimeType || mimeFromExt(rec.originalPath);
        }
      }

      if (!targetPath) {
        const searchDir = variant === 'enhanced' ? ENHANCED_DIR : ORIGINAL_DIR;
        const files = await fs.readdir(searchDir).catch(() => [] as string[]);
        const matched = files.find((f) => path.basename(f, path.extname(f)) === id);
        if (matched) {
          targetPath = path.join(searchDir, matched);
          mimeType = mimeFromExt(targetPath);
        }
      }

      if (!targetPath || !fsSync.existsSync(targetPath)) {
        return { ok: false, error: 'Recording file not found on disk.' };
      }

      const buf = await fs.readFile(targetPath);
      return {
        ok: true,
        base64: buf.toString('base64'),
        mimeType: mimeType || mimeFromExt(targetPath),
        filePath: targetPath,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to read recording.',
      };
    }
  });

  ipcMain.handle('audio:transcribe', async (_evt, payload: TranscribePayload): Promise<TranscribeResult> => {
    const startedAt = Date.now();
    try {
      // 1. Locate local Whisper binary
      const whisperBin = await findExecutable(['whisper-cli', 'whisper-cpp', 'whisper']);
      if (!whisperBin) {
        return {
          ok: false,
          available: false,
          engine: null,
          segments: [],
          reason:
            'No local Whisper binary found on this machine (checked whisper-cli, whisper-cpp, and whisper). Install whisper.cpp or openai-whisper for private offline transcription.',
          installHint: 'brew install whisper-cpp',
        };
      }

      // 2. Resolve audio file path
      let targetPath = payload?.filePath;
      let matchedRecording: SavedRecordingMeta | undefined;
      const manifest = await readManifest();

      if (payload?.recordingId) {
        const id = sanitizeId(payload.recordingId);
        matchedRecording = manifest.find((r) => r.id === id);
        if (matchedRecording) {
          if (payload.preferEnhanced !== false && matchedRecording.enhancedPath && fsSync.existsSync(matchedRecording.enhancedPath)) {
            targetPath = matchedRecording.enhancedPath;
          } else {
            targetPath = matchedRecording.originalPath;
          }
        }
      }

      if (!targetPath || !fsSync.existsSync(targetPath)) {
        return {
          ok: false,
          available: true,
          engine: whisperBin.name as TranscribeResult['engine'],
          segments: [],
          reason: 'Recording audio file not found on disk. Record and save a lecture clip first.',
        };
      }

      // 3. Run whisper-cli / whisper-cpp
      if (whisperBin.name === 'whisper-cli' || whisperBin.name === 'whisper-cpp') {
        const modelPath = await findWhisperCppModel();
        if (!modelPath) {
          return {
            ok: false,
            available: false,
            engine: whisperBin.name as 'whisper-cli' | 'whisper-cpp',
            segments: [],
            reason: `Found ${whisperBin.name} at ${whisperBin.path}, but no GGML model (*.bin) was found in ~/.mushin/models or ~/.cache/whisper.`,
            installHint:
              'mkdir -p ~/.mushin/models && curl -L -o ~/.mushin/models/ggml-base.en.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin',
          };
        }

        const prepared = await ensureWavForWhisperCpp(targetPath);
        if (prepared.error) {
          return {
            ok: false,
            available: true,
            engine: whisperBin.name as 'whisper-cli' | 'whisper-cpp',
            segments: [],
            reason: prepared.error,
          };
        }

        const outBase = path.join(os.tmpdir(), `mushin-whisper-out-${Date.now()}`);
        const args = ['-m', modelPath, '-f', prepared.wavPath, '-oj', '-of', outBase];
        if (payload?.language) {
          args.push('-l', payload.language);
        }

        const run = await execFileAsync(whisperBin.path, args, 180000);
        if (prepared.cleanup) {
          await fs.unlink(prepared.wavPath).catch(() => {});
        }

        let segments: TranscriptSegment[] = [];
        const jsonPath = `${outBase}.json`;
        if (fsSync.existsSync(jsonPath)) {
          try {
            const rawJson = await fs.readFile(jsonPath, 'utf8');
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed.transcription)) {
              segments = parsed.transcription
                .map((item: { timestamps?: { from?: string }; offsets?: { from?: number }; text?: string }) => {
                  const text = (item.text || '').trim();
                  if (!text || /^\[?(?:BLANK_AUDIO|SILENCE|NO_SPEECH)\]?$/i.test(text)) return null;
                  let sec = 0;
                  if (typeof item.offsets?.from === 'number') {
                    sec = item.offsets.from / 1000;
                  } else if (item.timestamps?.from) {
                    sec = parseTimestampClock(item.timestamps.from.replace(',', '.'));
                  }
                  return {
                    time: formatTimestamp(sec),
                    speaker: 'Speaker 1',
                    text,
                  };
                })
                .filter((x: TranscriptSegment | null): x is TranscriptSegment => x !== null);
            }
          } catch {
            // fallback to stdout parser
          } finally {
            await fs.unlink(jsonPath).catch(() => {});
          }
        }

        if (segments.length === 0) {
          segments = parseWhisperStdoutSegments(run.stdout);
        }

        if (run.code !== 0 && segments.length === 0) {
          return {
            ok: false,
            available: true,
            engine: whisperBin.name as 'whisper-cli' | 'whisper-cpp',
            segments: [],
            reason: run.stderr.trim() || `${whisperBin.name} exited with code ${run.code}`,
            elapsedMs: Date.now() - startedAt,
          };
        }

        if (matchedRecording && segments.length > 0) {
          const updated = manifest.map((m) => (m.id === matchedRecording!.id ? { ...m, transcript: segments } : m));
          await writeManifest(updated).catch(() => {});
        }

        return {
          ok: true,
          available: true,
          engine: whisperBin.name as 'whisper-cli' | 'whisper-cpp',
          segments,
          elapsedMs: Date.now() - startedAt,
        };
      }

      // 4. Run Python `whisper` CLI
      const tmpOutDir = path.join(os.tmpdir(), `mushin-py-whisper-${Date.now()}`);
      await fs.mkdir(tmpOutDir, { recursive: true });
      const pyArgs = [targetPath, '--model', 'base', '--output_format', 'json', '--output_dir', tmpOutDir];
      if (payload?.language) {
        pyArgs.push('--language', payload.language);
      }

      const run = await execFileAsync(whisperBin.path, pyArgs, 180000);
      let segments: TranscriptSegment[] = [];

      const baseName = path.basename(targetPath, path.extname(targetPath));
      const pyJsonPath = path.join(tmpOutDir, `${baseName}.json`);
      if (fsSync.existsSync(pyJsonPath)) {
        try {
          const parsed = JSON.parse(await fs.readFile(pyJsonPath, 'utf8'));
          if (Array.isArray(parsed.segments)) {
            segments = parsed.segments
              .map((seg: { start?: number; text?: string }) => {
                const text = (seg.text || '').trim();
                if (!text) return null;
                return {
                  time: formatTimestamp(typeof seg.start === 'number' ? seg.start : 0),
                  speaker: 'Speaker 1',
                  text,
                };
              })
              .filter((x: TranscriptSegment | null): x is TranscriptSegment => x !== null);
          }
        } catch {
          // ignore
        }
      }

      await fs.rm(tmpOutDir, { recursive: true, force: true }).catch(() => {});

      if (run.code !== 0 && segments.length === 0) {
        return {
          ok: false,
          available: true,
          engine: 'whisper',
          segments: [],
          reason: run.stderr.trim() || `whisper exited with code ${run.code}`,
          elapsedMs: Date.now() - startedAt,
        };
      }

      if (matchedRecording && segments.length > 0) {
        const updated = manifest.map((m) => (m.id === matchedRecording!.id ? { ...m, transcript: segments } : m));
        await writeManifest(updated).catch(() => {});
      }

      return {
        ok: true,
        available: true,
        engine: 'whisper',
        segments,
        elapsedMs: Date.now() - startedAt,
      };
    } catch (err) {
      return {
        ok: false,
        available: false,
        engine: null,
        segments: [],
        reason: err instanceof Error ? err.message : 'Transcription error.',
        elapsedMs: Date.now() - startedAt,
      };
    }
  });
}
