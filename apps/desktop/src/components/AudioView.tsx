import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FilePlus2,
  HardDrive,
  Loader2,
  Mic,
  Pause,
  Play,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from 'lucide-react';
import { SAMPLE_TRANSCRIPT } from '../data/sampleVault';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import type {
  ListRecordingsResult,
  ReadRecordingPayload,
  ReadRecordingResult,
  SavedRecordingMeta,
  SaveRecordingPayload,
  SaveRecordingResult,
  TranscribePayload,
  TranscribeResult,
  TranscriptSegment,
} from '../../electron/audioEngine';

interface AudioBridgeMethods {
  saveAudioRecording?: (payload: SaveRecordingPayload) => Promise<SaveRecordingResult>;
  listAudioRecordings?: () => Promise<ListRecordingsResult>;
  readAudioRecording?: (payload: ReadRecordingPayload) => Promise<ReadRecordingResult>;
  transcribeAudio?: (payload: TranscribePayload) => Promise<TranscribeResult>;
}

interface SessionRecording {
  id: string;
  title: string;
  createdAt: string;
  durationSec: number;
  mimeType: string;
  isDemo?: boolean;
  savedOnDisk?: boolean;
  originalPath?: string;
  enhancedPath?: string;
  objectUrl?: string;
  transcript: TranscriptSegment[];
}

const DEMO_ID = 'demo-mit-1806';
const BAR_COUNT = 48;
const IDLE_BARS = Array.from({ length: BAR_COUNT }, (_, i) => 14 + Math.round(Math.abs(Math.sin(i * 0.42)) * 46));

const DEMO_RECORDING: SessionRecording = {
  id: DEMO_ID,
  title: 'MIT 18.06 — Lecture 06 (Demo Preset)',
  createdAt: 'Sample Preset',
  durationSec: 1868, // 31:08
  mimeType: 'audio/demo',
  isDemo: true,
  transcript: SAMPLE_TRANSCRIPT,
};

function getAudioApi(): AudioBridgeMethods | undefined {
  return window.mushin as (typeof window.mushin & AudioBridgeMethods) | undefined;
}

function fmtClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseClockToSeconds(clock: string): number {
  const parts = clock.split(':').map((p) => Number(p) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode audio blob'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Offline speech-enhancement pass:
 * 85Hz high-pass -> 7.8kHz low-pass -> +3.5dB vocal presence EQ -> dynamics compressor
 * -> smooth RMS envelope noise gate -> 16kHz mono PCM WAV (whisper.cpp native format).
 */
async function renderEnhancedWavBlob(rawBlob: Blob): Promise<Blob | null> {
  try {
    const arrayBuf = await rawBlob.arrayBuffer();
    const decodeCtx = new AudioContext();
    let decoded: AudioBuffer;
    try {
      decoded = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
    } finally {
      await decodeCtx.close().catch(() => {});
    }

    const targetRate = 16000;
    const targetLength = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, targetLength, targetRate);

    const src = offline.createBufferSource();
    src.buffer = decoded;

    const hpf = offline.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 85;
    hpf.Q.value = 0.707;

    const lpf = offline.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 7600;
    lpf.Q.value = 0.707;

    const presence = offline.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2800;
    presence.Q.value = 1.1;
    presence.gain.value = 3.5;

    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -24;
    comp.knee.value = 18;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.005;
    comp.release.value = 0.18;

    const makeup = offline.createGain();
    makeup.gain.value = 1.35;

    src.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(presence);
    presence.connect(comp);
    comp.connect(makeup);
    makeup.connect(offline.destination);
    src.start(0);

    const rendered = await offline.startRendering();
    const channel = new Float32Array(rendered.getChannelData(0));

    // Smooth envelope noise gate (-42 dB threshold, soft floor 0.08)
    const threshold = 0.008;
    const floorGain = 0.08;
    let env = 0;
    let gateGain = floorGain;
    for (let i = 0; i < channel.length; i++) {
      const absVal = Math.abs(channel[i]);
      env = absVal > env ? env * 0.92 + absVal * 0.08 : env * 0.9992 + absVal * 0.0008;
      const targetGain = env > threshold ? 1.0 : floorGain;
      const coeff = targetGain > gateGain ? 0.025 : 0.002;
      gateGain += (targetGain - gateGain) * coeff;
      channel[i] = Math.max(-0.98, Math.min(0.98, channel[i] * gateGain));
    }

    return encodeMonoWav(channel, targetRate);
  } catch {
    return null;
  }
}

function buildMarkdownFromRecording(rec: SessionRecording, enhanced: boolean): string {
  const cleanTitle = rec.title.replace(/\s*\(Demo Preset\)\s*$/i, '').trim() || 'Lecture Notes';
  const modeLabel = enhanced
    ? 'Enhanced Audio (85Hz High-Pass · Noise Gate · Dynamics Compressor)'
    : 'Original Mic Audio';

  if (rec.isDemo) {
    return [
      `# ${cleanTitle} — Singular Value Decomposition`,
      '',
      `*Synthesized from timestamped local transcript (${modeLabel})*`,
      '',
      `$$A = U \\Sigma V^T$$`,
      '',
      '## Key Timestamped Moments',
      '',
      ...rec.transcript.map((row) => `- \`[${row.time}]\` **${row.speaker}:** ${row.text}`),
      '',
      '## Summary',
      '',
      '- Every rectangular matrix maps an orthogonal basis in row space to an orthogonal basis in column space `[28:14]`.',
      '- Truncating after $k$ singular values yields the optimal rank-$k$ approximation by Eckart–Young `[31:08]`.',
    ].join('\n');
  }

  if (rec.transcript.length > 0) {
    return [
      `# ${cleanTitle}`,
      '',
      `*Transcribed locally from ${fmtClock(rec.durationSec)} recording · ${modeLabel}*`,
      '',
      '## Timestamped Transcript',
      '',
      ...rec.transcript.map((row) => `- \`[${row.time}]\` **${row.speaker}:** ${row.text}`),
      '',
      '## Key Takeaways & Formulas',
      '',
      '- Add equations or ask Codex (`⌘L`) to distill definitions and proofs from the transcript above.',
    ].join('\n');
  }

  return [
    `# ${cleanTitle}`,
    '',
    `*Local lecture capture (${fmtClock(rec.durationSec)}) · ${modeLabel}*`,
    rec.originalPath ? `*Audio file:* \`${rec.originalPath}\`` : '',
    '',
    '## Timestamped Notes',
    '',
    '- `[00:00]` Opening context & problem framing',
    `- \`[${fmtClock(Math.floor(rec.durationSec / 2))}]\` Core derivation / key mechanism`,
    `- \`[${fmtClock(rec.durationSec)}]\` Summary & open questions`,
  ]
    .filter(Boolean)
    .join('\n');
}

export const AudioView: React.FC = () => {
  const {
    createNewNote,
    showToast,
    codexModel,
    codexEffort,
    aiProvider,
    apiBaseUrl,
    apiKey,
    apiModel,
  } = useWorkspaceStore();

  // Library & active clip
  const [recordings, setRecordings] = useState<SessionRecording[]>([DEMO_RECORDING]);
  const [activeId, setActiveId] = useState<string>(DEMO_ID);
  const [storageDir, setStorageDir] = useState<string>('~/.mushin/recordings');

  // Audio-synced live lecture notes & "Explain Last 90s" companion
  const [syncedNotes, setSyncedNotes] = useState<
    Array<{ id: string; timeSec: number; timeLabel: string; text: string }>
  >([]);
  const [syncedDraft, setSyncedDraft] = useState('');
  const [explaining90s, setExplaining90s] = useState(false);
  const [explanation90s, setExplanation90s] = useState<string | null>(null);

  // Input devices & recording state
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [recSeconds, setRecSeconds] = useState<number>(0);
  const [recordingTitle, setRecordingTitle] = useState<string>('');
  const [micError, setMicError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  // Playback & DSP state
  const [playing, setPlaying] = useState<boolean>(false);
  const [enhanced, setEnhanced] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(DEMO_RECORDING.durationSec);
  const [activeRow, setActiveRow] = useState<number>(2);
  const [bars, setBars] = useState<number[]>(IDLE_BARS);
  const [inputLevelDb, setInputLevelDb] = useState<number>(-60);
  const [gateOpen, setGateOpen] = useState<boolean>(false);

  // Transcription state
  const [transcribing, setTranscribing] = useState<boolean>(false);
  const [whisperNotice, setWhisperNotice] = useState<{
    reason: string;
    installHint?: string;
  } | null>(null);
  const [copiedHint, setCopiedHint] = useState<boolean>(false);

  // Refs for Web Audio / MediaRecorder
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recCtxRef = useRef<AudioContext | null>(null);
  const recAnalyserRef = useRef<AnalyserNode | null>(null);
  const recRafRef = useRef<number | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const recDurationRef = useRef<number>(0);

  // Playback HTMLAudioElement + live Web Audio DSP graph refs
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const playCtxRef = useRef<AudioContext | null>(null);
  const playNodesRef = useRef<{
    originalGain: GainNode;
    enhancedGain: GainNode;
    gateGain: GainNode;
    gateAnalyser: AnalyserNode;
    outAnalyser: AnalyserNode;
  } | null>(null);
  const playRafRef = useRef<number | null>(null);
  const enhancedRef = useRef<boolean>(enhanced);
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    enhancedRef.current = enhanced;
    const ctx = playCtxRef.current;
    const nodes = playNodesRef.current;
    if (ctx && nodes) {
      const now = ctx.currentTime;
      nodes.enhancedGain.gain.setTargetAtTime(enhanced ? 1 : 0, now, 0.02);
      nodes.originalGain.gain.setTargetAtTime(enhanced ? 0 : 1, now, 0.02);
    }
  }, [enhanced]);

  const activeRecording = useMemo(
    () => recordings.find((r) => r.id === activeId) || DEMO_RECORDING,
    [recordings, activeId]
  );

  // Load saved local recordings from Electron IPC
  const refreshLocalRecordings = useCallback(async () => {
    const api = getAudioApi();
    if (!api?.listAudioRecordings) return;
    try {
      const res = await api.listAudioRecordings();
      if (res.storageDir) setStorageDir(res.storageDir);
      if (res.ok) {
        const mapped: SessionRecording[] = res.recordings.map((m: SavedRecordingMeta) => ({
          id: m.id,
          title: m.title,
          createdAt: new Date(m.createdAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          durationSec: m.durationSec,
          mimeType: m.mimeType,
          savedOnDisk: true,
          originalPath: m.originalPath,
          enhancedPath: m.enhancedPath,
          transcript: m.transcript || [],
        }));

        setRecordings((prev) => {
          const urlById = new Map<string, string>();
          prev.forEach((item) => {
            if (item.objectUrl) urlById.set(item.id, item.objectUrl);
          });
          const merged = mapped.map((item) => ({
            ...item,
            objectUrl: urlById.get(item.id),
          }));
          return [...merged, DEMO_RECORDING];
        });
        if (mapped.length > 0) {
          setActiveId((curr) => (curr === DEMO_ID ? mapped[0].id : curr));
        }
      }
    } catch {
      // ignore IPC errors gracefully
    }
  }, []);

  // Enumerate microphone input devices
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list.filter((d) => d.kind === 'audioinput');
      setDevices(inputs);
      if (inputs.length > 0) {
        setSelectedDeviceId((curr) =>
          curr && inputs.some((d) => d.deviceId === curr) ? curr : inputs[0].deviceId
        );
      }
    } catch {
      // ignore if permission not yet granted
    }
  }, []);

  useEffect(() => {
    refreshLocalRecordings();
    refreshDevices();
    const handler = () => refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', handler);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handler);
    };
  }, [refreshLocalRecordings, refreshDevices]);

  // Cleanup all audio resources on unmount
  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      if (recRafRef.current) cancelAnimationFrame(recRafRef.current);
      if (playRafRef.current) cancelAnimationFrame(playRafRef.current);
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      recCtxRef.current?.close().catch(() => {});
      playCtxRef.current?.close().catch(() => {});
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Lazily build the live playback Web Audio speech-enhancement filter graph
  const ensurePlaybackGraph = useCallback(async () => {
    const audioEl = audioElRef.current;
    if (!audioEl) return null;

    if (!playCtxRef.current) {
      const ctx = new AudioContext();
      const source = ctx.createMediaElementSource(audioEl);

      // Dry path (Original Mic)
      const originalGain = ctx.createGain();
      originalGain.gain.value = enhancedRef.current ? 0 : 1;

      // Wet path (Speech Enhancement Chain: 85Hz HPF -> 7.8kHz LPF -> Vocal Presence -> Noise Gate -> Dynamics Compressor)
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.value = 85;
      hpf.Q.value = 0.707;

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = 7800;
      lpf.Q.value = 0.707;

      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2800;
      presence.Q.value = 1.1;
      presence.gain.value = 3.5;

      const gateAnalyser = ctx.createAnalyser();
      gateAnalyser.fftSize = 256;

      const gateGain = ctx.createGain();
      gateGain.gain.value = 1;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.knee.value = 18;
      compressor.ratio.value = 4.5;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.18;

      const makeup = ctx.createGain();
      makeup.gain.value = 1.35;

      const enhancedGain = ctx.createGain();
      enhancedGain.gain.value = enhancedRef.current ? 1 : 0;

      const outAnalyser = ctx.createAnalyser();
      outAnalyser.fftSize = 128;
      outAnalyser.smoothingTimeConstant = 0.74;

      // Wire dry path
      source.connect(originalGain);
      originalGain.connect(outAnalyser);

      // Wire wet speech-enhancement path
      source.connect(hpf);
      hpf.connect(lpf);
      lpf.connect(presence);
      presence.connect(gateAnalyser);
      gateAnalyser.connect(gateGain);
      gateGain.connect(compressor);
      compressor.connect(makeup);
      makeup.connect(enhancedGain);
      enhancedGain.connect(outAnalyser);

      outAnalyser.connect(ctx.destination);

      playCtxRef.current = ctx;
      playNodesRef.current = {
        originalGain,
        enhancedGain,
        gateGain,
        gateAnalyser,
        outAnalyser,
      };
    }

    if (playCtxRef.current.state === 'suspended') {
      await playCtxRef.current.resume();
    }
    return playNodesRef.current;
  }, []);

  // Load recording blob URL (from session or Electron disk) into <audio>
  const ensureRecordingUrl = useCallback(
    async (rec: SessionRecording): Promise<string | null> => {
      if (rec.isDemo) return null;
      if (rec.objectUrl) return rec.objectUrl;
      const api = getAudioApi();
      if (!api?.readAudioRecording) return null;

      const res = await api.readAudioRecording({ id: rec.id, variant: 'original' });
      if (!res.ok || !res.base64) return null;
      const blob = base64ToBlob(res.base64, res.mimeType || rec.mimeType || 'audio/webm');
      const url = URL.createObjectURL(blob);
      createdUrlsRef.current.push(url);
      setRecordings((prev) => prev.map((r) => (r.id === rec.id ? { ...r, objectUrl: url } : r)));
      return url;
    },
    []
  );

  // Demo playback animation fallback (only for MIT 18.06 preset)
  useEffect(() => {
    if (!playing || !activeRecording.isDemo) return;
    const id = window.setInterval(() => {
      setCurrentTime((t) => {
        const next = t + 0.15;
        return next >= activeRecording.durationSec ? 0 : next;
      });
      setBars((prev) =>
        prev.map((_, i) => 16 + Math.round(Math.abs(Math.sin(Date.now() / 210 + i * 0.42)) * 72))
      );
    }, 120);
    return () => window.clearInterval(id);
  }, [playing, activeRecording]);

  // Real playback rAF loop (live FFT visualizer + real-time Noise Gate envelope follower)
  const startPlaybackLoop = useCallback(() => {
    if (playRafRef.current) cancelAnimationFrame(playRafRef.current);

    const freqData = new Uint8Array(64);
    const timeData = new Float32Array(256);

    const tick = () => {
      const audioEl = audioElRef.current;
      const nodes = playNodesRef.current;
      const ctx = playCtxRef.current;

      if (!audioEl || audioEl.paused || audioEl.ended) {
        setGateOpen(false);
        return;
      }

      setCurrentTime(audioEl.currentTime);
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        setDuration(audioEl.duration);
      }

      if (nodes && ctx) {
        // Real-time noise gate RMS detector
        nodes.gateAnalyser.getFloatTimeDomainData(timeData);
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          sumSq += timeData[i] * timeData[i];
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        const db = rms > 1e-6 ? 20 * Math.log10(rms) : -60;
        setInputLevelDb(Math.max(-60, Math.min(0, Math.round(db))));

        const isSpeech = rms > 0.008;
        setGateOpen(isSpeech);
        const now = ctx.currentTime;
        nodes.gateGain.gain.setTargetAtTime(isSpeech ? 1.0 : 0.06, now, isSpeech ? 0.015 : 0.14);

        // Live FFT frequency spectrum bars
        nodes.outAnalyser.getByteFrequencyData(freqData);
        const nextBars: number[] = [];
        for (let i = 0; i < BAR_COUNT; i++) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / BAR_COUNT) * (freqData.length * 0.85)));
          const pct = Math.max(8, Math.min(96, Math.round((freqData[bin] / 255) * 96)));
          nextBars.push(pct);
        }
        setBars(nextBars);
      }

      playRafRef.current = requestAnimationFrame(tick);
    };

    playRafRef.current = requestAnimationFrame(tick);
  }, []);

  // Sync active transcript highlight with current playback time
  useEffect(() => {
    const rows = activeRecording.transcript;
    if (rows.length === 0) return;
    let found = 0;
    for (let i = 0; i < rows.length; i++) {
      if (parseClockToSeconds(rows[i].time) <= currentTime + 0.5) {
        found = i;
      }
    }
    setActiveRow(found);
  }, [currentTime, activeRecording.transcript]);

  const stopPlayback = useCallback(() => {
    if (playRafRef.current) {
      cancelAnimationFrame(playRafRef.current);
      playRafRef.current = null;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    setPlaying(false);
    setGateOpen(false);
  }, []);

  const handleTogglePlay = async () => {
    if (recordingState !== 'idle') {
      showToast('Stop recording before playing back');
      return;
    }

    if (playing) {
      stopPlayback();
      return;
    }

    if (activeRecording.isDemo) {
      setPlaying(true);
      setDuration(activeRecording.durationSec);
      return;
    }

    const url = await ensureRecordingUrl(activeRecording);
    if (!url || !audioElRef.current) {
      showToast('Could not load audio file for playback');
      return;
    }

    if (audioElRef.current.src !== url) {
      audioElRef.current.src = url;
    }

    await ensurePlaybackGraph();
    try {
      await audioElRef.current.play();
      setPlaying(true);
      startPlaybackLoop();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Playback failed');
    }
  };

  const handleSeek = async (targetSec: number) => {
    setCurrentTime(targetSec);
    if (activeRecording.isDemo) {
      showToast(`Seeked demo transcript to ${fmtClock(targetSec)}`);
      return;
    }
    const url = await ensureRecordingUrl(activeRecording);
    if (url && audioElRef.current) {
      if (audioElRef.current.src !== url) {
        audioElRef.current.src = url;
      }
      audioElRef.current.currentTime = Math.max(0, targetSec);
      if (!playing) {
        await ensurePlaybackGraph();
        await audioElRef.current.play().catch(() => {});
        setPlaying(true);
        startPlaybackLoop();
      }
    }
  };

  const handleSelectRecording = (rec: SessionRecording) => {
    stopPlayback();
    setActiveId(rec.id);
    setCurrentTime(0);
    setDuration(rec.durationSec || 0);
    setBars(IDLE_BARS);
    setWhisperNotice(null);
    if (audioElRef.current) {
      audioElRef.current.currentTime = 0;
      if (rec.objectUrl) {
        audioElRef.current.src = rec.objectUrl;
      }
    }
  };

  // Start live microphone FFT loop while recording
  const startMicVisualizerLoop = useCallback(() => {
    if (recRafRef.current) cancelAnimationFrame(recRafRef.current);
    const freqData = new Uint8Array(64);
    const timeData = new Float32Array(256);

    const tick = () => {
      const analyser = recAnalyserRef.current;
      if (!analyser) return;

      analyser.getByteFrequencyData(freqData);
      analyser.getFloatTimeDomainData(timeData);

      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        sumSq += timeData[i] * timeData[i];
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const db = rms > 1e-6 ? 20 * Math.log10(rms) : -60;
      setInputLevelDb(Math.max(-60, Math.min(0, Math.round(db))));
      setGateOpen(rms > 0.008);

      const nextBars: number[] = [];
      for (let i = 0; i < BAR_COUNT; i++) {
        const bin = Math.min(freqData.length - 1, Math.floor((i / BAR_COUNT) * (freqData.length * 0.85)));
        const pct = Math.max(8, Math.min(96, Math.round((freqData[bin] / 255) * 96)));
        nextBars.push(pct);
      }
      setBars(nextBars);

      recRafRef.current = requestAnimationFrame(tick);
    };

    recRafRef.current = requestAnimationFrame(tick);
  }, []);

  const handleStartRecording = async () => {
    setMicError(null);
    setWhisperNotice(null);
    stopPlayback();

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone capture is not supported in this environment.');
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: selectedDeviceId
          ? {
              deviceId: { exact: selectedDeviceId },
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            }
          : {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;

      // Refresh device labels now that permission is granted
      refreshDevices();

      // Web Audio AnalyserNode for real-time FFT waveform
      const recCtx = new AudioContext();
      const source = recCtx.createMediaStreamSource(stream);
      const analyser = recCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      recCtxRef.current = recCtx;
      recAnalyserRef.current = analyser;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime = preferredTypes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || '';

      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recDurationRef.current = 0;
      setRecSeconds(0);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          chunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        const rawBlob = new Blob(chunksRef.current, { type: mimeType });
        const finalDuration = Math.max(1, recDurationRef.current);
        const clipId = `rec-${Date.now()}`;
        const clipTitle =
          recordingTitle.trim() ||
          `Lecture ${new Date().toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`;

        const objectUrl = URL.createObjectURL(rawBlob);
        createdUrlsRef.current.push(objectUrl);

        setSaving(true);
        let savedMeta: SavedRecordingMeta | undefined;

        try {
          // Offline speech-enhanced 16kHz WAV rendering for ~/.mushin/recordings/enhanced/
          const enhancedWavBlob = await renderEnhancedWavBlob(rawBlob);
          const api = getAudioApi();
          if (api?.saveAudioRecording) {
            const originalBase64 = await blobToBase64(rawBlob);
            const enhancedBase64 = enhancedWavBlob ? await blobToBase64(enhancedWavBlob) : undefined;
            const res = await api.saveAudioRecording({
              id: clipId,
              title: clipTitle,
              durationSec: finalDuration,
              mimeType,
              originalBase64,
              enhancedBase64,
              enhancedMimeType: enhancedWavBlob ? 'audio/wav' : undefined,
            });
            if (res.ok && res.recording) {
              savedMeta = res.recording;
            }
          }
        } catch {
          // keep in-memory clip even if disk save fails
        } finally {
          setSaving(false);
        }

        const newRec: SessionRecording = {
          id: savedMeta?.id || clipId,
          title: savedMeta?.title || clipTitle,
          createdAt: 'Just now',
          durationSec: finalDuration,
          mimeType,
          savedOnDisk: Boolean(savedMeta),
          originalPath: savedMeta?.originalPath,
          enhancedPath: savedMeta?.enhancedPath,
          objectUrl,
          transcript: [],
        };

        setRecordings((prev) => [newRec, ...prev.filter((r) => r.id !== newRec.id)]);
        setActiveId(newRec.id);
        setCurrentTime(0);
        setDuration(finalDuration);
        setRecordingTitle('');
        if (audioElRef.current) {
          audioElRef.current.src = objectUrl;
        }
        showToast(
          savedMeta
            ? 'Recording saved — transcribing locally…'
            : 'Recording captured in session'
        );

        // Automatically transcribe locally right after stopping so transcript appears immediately
        if (savedMeta) {
          void runLocalTranscription(newRec);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordingState('recording');

      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      recTimerRef.current = window.setInterval(() => {
        recDurationRef.current += 1;
        setRecSeconds(recDurationRef.current);
      }, 1000);

      startMicVisualizerLoop();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Microphone permission denied. Grant microphone access in System Settings to record.'
            : err.message
          : 'Unable to access microphone.';
      setMicError(msg);
    }
  };

  const handlePauseResumeRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    if (recordingState === 'recording' && recorder.state === 'recording') {
      recorder.pause();
      setRecordingState('paused');
      if (recTimerRef.current) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      if (recRafRef.current) {
        cancelAnimationFrame(recRafRef.current);
        recRafRef.current = null;
      }
    } else if (recordingState === 'paused' && recorder.state === 'paused') {
      recorder.resume();
      setRecordingState('recording');
      recTimerRef.current = window.setInterval(() => {
        recDurationRef.current += 1;
        setRecSeconds(recDurationRef.current);
      }, 1000);
      startMicVisualizerLoop();
    }
  };

  const handleStopRecording = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recRafRef.current) {
      cancelAnimationFrame(recRafRef.current);
      recRafRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    recCtxRef.current?.close().catch(() => {});
    recCtxRef.current = null;
    recAnalyserRef.current = null;
    setRecordingState('idle');
    setGateOpen(false);
    setBars(IDLE_BARS);
  };

  // Run local whisper transcription via Electron IPC
  const runLocalTranscription = async (target: SessionRecording): Promise<TranscriptSegment[] | null> => {
    if (target.isDemo) {
      return target.transcript;
    }

    const api = getAudioApi();
    if (!api?.transcribeAudio) {
      setWhisperNotice({
        reason: 'Local Whisper IPC is available in the Electron desktop runtime. Run Mushin desktop with whisper-cli or whisper installed.',
        installHint: 'brew install whisper-cpp',
      });
      return null;
    }

    setTranscribing(true);
    setWhisperNotice(null);
    try {
      const res = await api.transcribeAudio({
        recordingId: target.id,
        filePath: enhanced && target.enhancedPath ? target.enhancedPath : target.originalPath,
        preferEnhanced: enhanced,
      });

      if (!res.available) {
        setWhisperNotice({
          reason:
            res.reason ||
            'No local Whisper binary detected. Install whisper.cpp or openai-whisper for offline transcription.',
          installHint: res.installHint || 'brew install whisper-cpp',
        });
        return null;
      }

      if (!res.ok) {
        setWhisperNotice({
          reason: res.reason || 'Local transcription did not return text.',
          installHint: res.installHint,
        });
        return null;
      }

      const segs = res.segments || [];
      setRecordings((prev) => prev.map((r) => (r.id === target.id ? { ...r, transcript: segs } : r)));
      showToast(
        segs.length > 0
          ? `Transcribed ${segs.length} segments locally via ${res.engine}`
          : `Transcription completed (${res.engine}) — no speech detected`
      );
      return segs;
    } catch (err) {
      setWhisperNotice({
        reason: err instanceof Error ? err.message : 'Transcription request failed.',
      });
      return null;
    } finally {
      setTranscribing(false);
    }
  };

  // 1-click "Transcribe & Generate Note" flow
  const handleTranscribeAndGenerateNote = async () => {
    if (recordingState !== 'idle') {
      showToast('Stop recording first to transcribe & generate a note');
      return;
    }

    let recToUse = activeRecording;
    if (!recToUse.isDemo && recToUse.transcript.length === 0) {
      const segs = await runLocalTranscription(recToUse);
      if (segs && segs.length > 0) {
        recToUse = { ...recToUse, transcript: segs };
      }
    }

    const noteTitle = recToUse.isDemo
      ? 'Lecture 06 — SVD (Generated)'
      : `${recToUse.title} — Notes`;
    const folder = recToUse.isDemo ? 'Linear Algebra' : 'Lectures';
    const markdown = buildMarkdownFromRecording(recToUse, enhanced);

    createNewNote(noteTitle, folder, markdown);
    showToast(
      recToUse.transcript.length > 0
        ? `Generated timestamp-linked note from ${recToUse.transcript.length} segments`
        : 'Created timestamped lecture note template'
    );
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto px-6 sm:px-10 py-7 bg-[var(--bg)]">
      {/* Hidden native audio element connected to the live Web Audio DSP enhancement chain */}
      <audio
        ref={audioElRef}
        onEnded={() => {
          stopPlayback();
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        className="hidden"
      />

      <div className="max-w-[780px] mx-auto space-y-6">
        {/* Header + 1-Click Transcribe & Generate Note CTA */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[22px] tracking-[-0.02em] font-semibold text-[var(--fg)]">
              Lecture Audio Intelligence
            </h1>
            <p className="text-[13px] text-[var(--muted)] mt-1">
              Local mic capture → real-time 85Hz HPF + noise gate + compressor → offline Whisper notes.
            </p>
          </div>
          <button
            onClick={handleTranscribeAndGenerateNote}
            disabled={transcribing || saving}
            className="btn-tactile flex items-center gap-1.5 px-3.5 py-2 rounded-[7px] text-[12.5px] fw-510 shrink-0 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
          >
            {transcribing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FilePlus2 className="w-3.5 h-3.5" />
            )}
            <span>{transcribing ? 'Transcribing…' : 'Transcribe & Generate Note'}</span>
          </button>
        </div>

        {/* Concentric Nested-Shell Recorder & Live DSP Player Card */}
        <div className="shell-outer">
          {/* Card Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[12px]">
            <div className="flex items-center gap-2 min-w-0">
              {recordingState === 'recording' && (
                <span className="w-2 h-2 rounded-full bg-[#ef4444] animate-pulse shrink-0" />
              )}
              <span className="fw-510 text-[var(--fg)] truncate">
                {recordingState !== 'idle'
                  ? recordingTitle.trim() || 'Live Microphone Capture'
                  : activeRecording.title}
              </span>
              <span className="mono text-[11px] text-[var(--muted)] shrink-0">
                {recordingState !== 'idle'
                  ? fmtClock(recSeconds)
                  : `${fmtClock(currentTime)} / ${fmtClock(duration)}`}
              </span>
            </div>

            {/* Enhanced vs Original Real-Time A/B Toggle */}
            <div
              className="inline-flex rounded-[6px] border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11px]"
              title="Real-time Web Audio A/B switch: 85Hz High-Pass + Noise Gate + Presence EQ + Dynamics Compressor"
            >
              <button
                onClick={() => setEnhanced(true)}
                className={`px-2 py-0.5 rounded-[4px] flex items-center gap-1 transition-colors ${
                  enhanced ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510' : 'text-[var(--muted)]'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                <span>Enhanced DSP</span>
              </button>
              <button
                onClick={() => setEnhanced(false)}
                className={`px-2 py-0.5 rounded-[4px] transition-colors ${
                  !enhanced ? 'bg-[var(--surface-elevated)] text-[var(--fg)] fw-510' : 'text-[var(--muted)]'
                }`}
              >
                Original Mic
              </button>
            </div>
          </div>

          <div className="shell-inner p-4 space-y-4">
            {/* Input Device Selector & Clip Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
              <label className="flex items-center gap-2 px-2.5 h-8 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)]">
                <Mic className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
                <select
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  disabled={recordingState !== 'idle'}
                  className="w-full bg-transparent text-[var(--fg-2)] outline-none text-[12px] truncate"
                >
                  {devices.length === 0 ? (
                    <option value="">Default Microphone</option>
                  ) : (
                    devices.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId} className="bg-[var(--surface)] text-[var(--fg)]">
                        {d.label || `Audio Input ${i + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <input
                type="text"
                value={recordingTitle}
                onChange={(e) => setRecordingTitle(e.target.value)}
                disabled={recordingState !== 'idle'}
                placeholder="Optional lecture title before recording…"
                className="h-8 px-2.5 rounded-[7px] border border-[var(--border-soft)] bg-[var(--bg)] text-[12px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none focus:border-[var(--accent)]"
              />
            </div>

            {/* Live FFT Waveform Visualizer */}
            <div className="space-y-2">
              <div className="h-24 px-3 rounded-md border border-[var(--border-soft)] bg-[var(--bg)] flex items-center gap-[3px] relative overflow-hidden">
                {bars.map((h, i) => {
                  const barPct = (i / BAR_COUNT) * 100;
                  const played = recordingState !== 'idle' || barPct <= progressPct;
                  return (
                    <div
                      key={i}
                      className="flex-1 rounded-full transition-[height] duration-75"
                      style={{
                        height: `${Math.max(8, h)}%`,
                        backgroundColor:
                          recordingState === 'recording'
                            ? '#ef4444'
                            : played
                              ? 'var(--accent)'
                              : 'var(--border)',
                        opacity: recordingState === 'recording' ? 0.88 : played ? 0.92 : 0.55,
                      }}
                    />
                  );
                })}
              </div>

              {/* Interactive Playback Scrubber */}
              {recordingState === 'idle' && (
                <div className="flex items-center gap-2.5">
                  <span className="mono text-[10.5px] text-[var(--meta)] w-10">{fmtClock(currentTime)}</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.round(duration))}
                    step={0.5}
                    value={Math.min(currentTime, Math.max(1, duration))}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="flex-1 accent-[var(--accent)] h-1 cursor-pointer"
                  />
                  <span className="mono text-[10.5px] text-[var(--meta)] w-10 text-right">{fmtClock(duration)}</span>
                </div>
              )}
            </div>

            {/* Transport Controls & Live DSP Chain Readout */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {recordingState === 'idle' ? (
                  <button
                    onClick={handleStartRecording}
                    disabled={saving}
                    className="btn-tactile flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg)] text-[12px] fw-510"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#ef4444]" />
                    <span>{saving ? 'Saving…' : 'Record Mic'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handleStopRecording}
                      className="btn-tactile flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] fw-510"
                      style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop & Save</span>
                    </button>
                    <button
                      onClick={handlePauseResumeRecording}
                      className="btn-quiet flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)]"
                    >
                      {recordingState === 'paused' ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  </>
                )}

                {recordingState === 'idle' && (
                  <>
                    <button
                      onClick={handleTogglePlay}
                      className="btn-quiet flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)]"
                    >
                      {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{playing ? 'Pause' : enhanced ? 'Play Enhanced' : 'Play Original'}</span>
                    </button>

                    {!activeRecording.isDemo && (
                      <button
                        onClick={() => runLocalTranscription(activeRecording)}
                        disabled={transcribing}
                        className="btn-quiet flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12px] text-[var(--fg-2)] hover:text-[var(--fg)] disabled:opacity-50"
                      >
                        {transcribing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                        )}
                        <span>{transcribing ? 'Running Whisper…' : 'Transcribe Local'}</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] mono text-[var(--muted)]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {enhanced ? '85Hz HPF · Gate · Comp' : 'Dry Bypass'}
                </span>
                {(recordingState === 'recording' || (playing && !activeRecording.isDemo)) && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] border"
                    style={{
                      borderColor: gateOpen ? 'var(--accent)' : 'var(--border)',
                      color: gateOpen ? 'var(--fg)' : 'var(--meta)',
                    }}
                  >
                    {inputLevelDb} dB · {gateOpen ? 'Voice' : 'Gated'}
                  </span>
                )}
              </div>
            </div>

            {micError && (
              <div className="flex items-start gap-2 p-2.5 rounded-[7px] border border-[#ef4444]/30 bg-[#ef4444]/10 text-[12px] text-[var(--fg-2)]">
                <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0 mt-0.5" />
                <span>{micError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Clean Local Whisper Availability Guidance Banner */}
        {whisperNotice && (
          <div className="p-3.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] space-y-2">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <div className="text-[12.5px] text-[var(--fg-2)] leading-relaxed">
                <div className="fw-510 text-[var(--fg)]">Offline Whisper Setup Needed</div>
                <p className="mt-0.5 text-[var(--muted)]">{whisperNotice.reason}</p>
              </div>
            </div>
            {whisperNotice.installHint && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--border-soft)]">
                <code className="mono text-[11.5px] text-[var(--fg-2)] truncate">
                  {whisperNotice.installHint}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(whisperNotice.installHint || '');
                    setCopiedHint(true);
                    setTimeout(() => setCopiedHint(false), 1800);
                  }}
                  className="btn-quiet flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--fg)] shrink-0"
                >
                  {copiedHint ? <Check className="w-3 h-3 text-[var(--accent)]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHint ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Saved Local Recordings + Quick Demo Preset Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Recordings ({recordings.length}) · {storageDir}</span>
            </div>
            <button
              onClick={refreshLocalRecordings}
              className="btn-quiet flex items-center gap-1 text-[11px] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recordings.map((rec) => {
              const selected = rec.id === activeRecording.id;
              return (
                <button
                  key={rec.id}
                  onClick={() => handleSelectRecording(rec)}
                  className="btn-quiet text-left p-2.5 rounded-[8px] border flex items-center justify-between gap-2.5"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border-soft)',
                    backgroundColor: selected ? 'var(--surface-elevated)' : 'var(--surface)',
                  }}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    {rec.isDemo ? (
                      <Volume2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    ) : (
                      <Radio className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[12.5px] fw-510 text-[var(--fg)] truncate">{rec.title}</div>
                      <div className="text-[11px] text-[var(--muted)] flex items-center gap-1.5">
                        <span>{rec.createdAt}</span>
                        {rec.enhancedPath && <span>· Enhanced WAV</span>}
                      </div>
                    </div>
                  </div>
                  <span className="mono text-[11px] text-[var(--meta)] shrink-0">
                    {fmtClock(rec.durationSec)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Timestamp-Linked Synchronized Transcript */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--meta)] fw-510">
              Synchronized Transcript (Click any line to seek)
            </div>
            {activeRecording.transcript.length > 0 && (
              <span className="mono text-[11px] text-[var(--meta)]">
                {activeRecording.transcript.length} segments
              </span>
            )}
          </div>

          {recordingState !== 'idle' ? (
            <div className="p-5 rounded-[10px] border border-[var(--accent)]/40 bg-[var(--surface)] text-center space-y-2">
              <div className="inline-flex items-center gap-2 text-[13px] fw-510 text-[var(--fg)]">
                <span className="w-2 h-2 rounded-full bg-[#ef4444] animate-pulse" />
                <span>
                  {recordingState === 'recording' ? 'Listening & capturing microphone…' : 'Recording paused'}
                </span>
              </div>
              <p className="text-[12px] text-[var(--muted)]">
                Your timestamped transcript will be generated automatically as soon as you click{' '}
                <span className="fw-510 text-[var(--fg-2)]">Stop</span>.
              </p>
            </div>
          ) : saving || transcribing ? (
            <div className="p-5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-center space-y-2">
              <div className="inline-flex items-center gap-2 text-[13px] fw-510 text-[var(--fg)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                <span>{saving ? 'Enhancing audio & saving WAV…' : 'Transcribing lecture locally with Whisper…'}</span>
              </div>
              <p className="text-[12px] text-[var(--muted)]">
                Running 100% offline on your device. Transcript will appear here momentarily.
              </p>
            </div>
          ) : activeRecording.transcript.length === 0 ? (
            <div className="p-5 rounded-[10px] border border-dashed border-[var(--border)] bg-[var(--surface)] text-center space-y-2">
              <p className="text-[13px] text-[var(--fg-2)]">
                No transcript yet for <span className="fw-510 text-[var(--fg)]">{activeRecording.title}</span>.
              </p>
              <p className="text-[12px] text-[var(--muted)]">
                Click <span className="fw-510 text-[var(--fg-2)]">Transcribe Local</span> to run local Whisper, or{' '}
                <span className="fw-510 text-[var(--fg-2)]">Transcribe &amp; Generate Note</span> to open a timestamped note.
              </p>
              {!activeRecording.isDemo && (
                <button
                  type="button"
                  onClick={() => void runLocalTranscription(activeRecording)}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[12px] fw-510 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Transcribe This Recording Now</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {activeRecording.transcript.map((row, idx) => {
                const active = idx === activeRow;
                return (
                  <button
                    key={`${row.time}-${idx}`}
                    onClick={() => {
                      setActiveRow(idx);
                      handleSeek(parseClockToSeconds(row.time));
                    }}
                    className="btn-quiet w-full text-left p-3 rounded-[8px] border flex items-start gap-3"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border-soft)',
                      backgroundColor: active ? 'var(--surface-elevated)' : 'var(--surface)',
                    }}
                  >
                    <span className="mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--muted)] shrink-0">
                      {row.time}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11.5px] fw-510 text-[var(--fg)]">{row.speaker}</div>
                      <p className="text-[13px] leading-relaxed text-[var(--fg-2)] mt-0.5">{row.text}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Audio-Synced Lecture Notes + Explain Last 90 Seconds */}
        <div className="shell-outer">
          <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
            <span className="fw-510 text-[var(--fg)]">Audio-Synced Lecture Notes</span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={explaining90s}
                onClick={async () => {
                  const anchorSec = recordingState === 'recording' ? recSeconds : currentTime;
                  const windowRows = activeRecording.transcript.filter((r) => {
                    const sec = parseClockToSeconds(r.time);
                    return sec <= anchorSec + 10 && sec >= Math.max(0, anchorSec - 90);
                  });
                  const recentText = [
                    ...windowRows.map((r) => `[${r.time}] ${r.speaker}: ${r.text}`),
                    ...syncedNotes.slice(-4).map((n) => `[${n.timeLabel}] Student note: ${n.text}`),
                  ].join('\n');
                  const sourceText =
                    recentText ||
                    activeRecording.transcript
                      .slice(-3)
                      .map((r) => `[${r.time}] ${r.text}`)
                      .join('\n') ||
                    `Lecture: ${activeRecording.title}`;

                  setExplaining90s(true);
                  setExplanation90s(null);
                  try {
                    if (window.mushin?.codexAsk) {
                      const res = await window.mushin.codexAsk({
                        prompt:
                          'A student just zoned out during this STEM lecture. Explain what was covered in the last 90 seconds in 3 clear bullet points: (1) Plain-English intuition, (2) Key equation or concept, (3) Why it matters next.',
                        noteTitle: activeRecording.title,
                        noteContent: sourceText,
                        model: codexModel,
                        effort: codexEffort === 'auto' ? 'low' : codexEffort,
                        provider: aiProvider,
                        apiBaseUrl,
                        apiKey,
                        apiModel,
                      });
                      if (res.ok && res.text) {
                        setExplanation90s(res.text);
                        return;
                      }
                    }
                    setExplanation90s(
                      `Quick Recap (${fmtClock(Math.max(0, anchorSec - 90))} – ${fmtClock(anchorSec)}):\n${sourceText}`
                    );
                  } finally {
                    setExplaining90s(false);
                  }
                }}
                className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--fg)] hover:border-[var(--accent)] flex items-center gap-1.5 disabled:opacity-55"
              >
                <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                <span>{explaining90s ? 'Explaining…' : 'Explain Last 90s'}</span>
              </button>
              {syncedNotes.length > 0 && (
                <button
                  onClick={() => {
                    const md = [
                      `# ${activeRecording.title} — Synced Notes`,
                      '',
                      ...syncedNotes.map((n) => `- \`[${n.timeLabel}]\` ${n.text}`),
                    ].join('\n');
                    createNewNote(`${activeRecording.title} (Synced)`, 'Lectures', md);
                    showToast('Saved audio-synced notes to Lectures');
                  }}
                  className="btn-quiet px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--fg-2)] hover:text-[var(--fg)]"
                >
                  Save to Note
                </button>
              )}
            </div>
          </div>
          <div className="shell-inner p-3 space-y-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = syncedDraft.trim();
                if (!text) return;
                const timeSec = recordingState === 'recording' ? recSeconds : currentTime;
                setSyncedNotes((prev) => [
                  ...prev,
                  {
                    id: `sn-${Date.now()}`,
                    timeSec,
                    timeLabel: fmtClock(timeSec),
                    text,
                  },
                ]);
                setSyncedDraft('');
              }}
              className="flex items-center gap-2"
            >
              <span className="mono text-[11px] px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--accent)] shrink-0">
                {fmtClock(recordingState === 'recording' ? recSeconds : currentTime)}
              </span>
              <input
                value={syncedDraft}
                onChange={(e) => setSyncedDraft(e.target.value)}
                placeholder="Type a quick lecture note and press Enter — stamps automatically at current audio time…"
                className="flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg)] text-[12.5px] text-[var(--fg)] placeholder:text-[var(--meta)] outline-none focus:border-[var(--accent)]"
              />
            </form>

            {syncedNotes.length > 0 && (
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {syncedNotes.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSeek(item.timeSec)}
                    className="w-full text-left px-2.5 py-1.5 rounded-[6px] border border-[var(--border-soft)] bg-[var(--bg)] hover:border-[var(--accent)] flex items-center gap-2.5 text-[12px]"
                  >
                    <span className="mono text-[10.5px] text-[var(--accent)] shrink-0">
                      {item.timeLabel}
                    </span>
                    <span className="text-[var(--fg-2)] truncate">{item.text}</span>
                  </button>
                ))}
              </div>
            )}

            {explanation90s && (
              <div className="p-3 rounded-[7px] border border-[var(--accent)]/40 bg-[var(--bg)] text-[12.5px] leading-relaxed text-[var(--fg-2)] whitespace-pre-wrap">
                <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--accent)] fw-510 mb-1">
                  Last 90 Seconds — Quick Breakdown
                </div>
                {explanation90s}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
