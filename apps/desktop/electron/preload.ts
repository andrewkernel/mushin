import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type {
  RebuildIndexInput,
  RebuildIndexResult,
  SearchIndexInput,
  SearchIndexResult,
} from './vaultIndex';
import type {
  CodexGeneratePracticePayload,
  CodexGeneratePracticeResult,
  CodexInterpretMathPayload,
  CodexInterpretMathResult,
  CodexProposeEditPayload,
  CodexProposeEditResult,
  CodexRuntimeInfo,
  CodexStreamEvent,
  CodexStreamPayload,
  CodexStreamResult,
} from './codexAgent';
import type {
  ListRecordingsResult,
  ReadRecordingPayload,
  ReadRecordingResult,
  SaveRecordingPayload,
  SaveRecordingResult,
  TranscribePayload,
  TranscribeResult,
} from './audioEngine';

export interface VaultNoteFile {
  id: string;
  title: string;
  folder: string;
  filePath: string;
  content: string;
}

export interface CodexStatusResult {
  available: boolean;
  version: string;
  loggedIn: boolean;
}

export interface CodexAskPayload {
  prompt: string;
  noteTitle: string;
  noteContent: string;
  model: string;
  effort: string;
  provider?: 'codex' | 'ollama' | 'api';
  apiBaseUrl?: string;
  apiKey?: string;
  apiModel?: string;
}

export interface CodexAskResult {
  ok: boolean;
  text?: string;
  error?: string;
  elapsedMs?: number;
}

export interface MushinBridge {
  platform: NodeJS.Platform;
  // Vault & Export
  openVaultFolder: () => Promise<{ folderPath: string; name: string; files: VaultNoteFile[] } | null>;
  loadVaultFolder: (folderPath: string) => Promise<{ folderPath: string; name: string; files: VaultNoteFile[] } | null>;
  onVaultExternalChange: (
    listener: (payload: { folderPath: string; name: string; files: VaultNoteFile[] }) => void
  ) => () => void;
  writeNoteFile: (filePath: string, content: string) => Promise<{ ok: boolean }>;
  createNoteFile: (
    vaultPath: string,
    folder: string,
    title: string,
    content: string
  ) => Promise<{ ok: boolean; filePath?: string; title?: string }>;
  createVaultFolder: (vaultPath: string, folderName: string) => Promise<{ ok: boolean; folder?: string }>;
  moveNoteFile: (
    vaultPath: string,
    oldFilePath: string,
    targetFolder: string
  ) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
  saveVaultAsset: (
    vaultPath: string | null,
    base64Data: string,
    mimeType: string
  ) => Promise<{ ok: boolean; filePath?: string; relativePath?: string; dataUrl?: string }>;
  renameNoteFile: (
    oldFilePath: string,
    newTitle: string
  ) => Promise<{ ok: boolean; filePath?: string; title?: string; error?: string }>;
  deleteNoteFile: (filePath: string) => Promise<{ ok: boolean }>;
  pickAttachment: () => Promise<{
    ok: boolean;
    name?: string;
    mimeType?: string;
    kind?: 'pdf' | 'image';
    dataUrl?: string;
    error?: string;
  }>;
  exportPortableHtml: (suggestedName: string, htmlContent: string) => Promise<{ ok: boolean; filePath?: string }>;
  exportPdf: (suggestedName: string) => Promise<{ ok: boolean; filePath?: string }>;
  exportTextFile: (
    suggestedName: string,
    content: string,
    filterName: string,
    extension: string
  ) => Promise<{ ok: boolean; filePath?: string }>;
  openExternal: (url: string) => Promise<void>;
  // Local Vault Indexing & Full-Text Search
  indexRebuild: (payload: RebuildIndexInput) => Promise<RebuildIndexResult>;
  indexSearch: (
    payload: SearchIndexInput,
    options?: { limit?: number; folder?: string }
  ) => Promise<SearchIndexResult>;
  // Codex CLI & Streaming Workspace Agent
  codexStatus: () => Promise<CodexStatusResult>;
  codexAsk: (payload: CodexAskPayload) => Promise<CodexAskResult>;
  codexLogin: () => Promise<{ ok: boolean }>;
  codexStream: (payload: CodexStreamPayload) => Promise<CodexStreamResult>;
  codexCancel: (requestId?: string) => Promise<{ ok: boolean; cancelled: number }>;
  onCodexStreamEvent: (listener: (event: CodexStreamEvent) => void) => () => void;
  codexGeneratePractice: (payload: CodexGeneratePracticePayload) => Promise<CodexGeneratePracticeResult>;
  codexProposeNoteEdit: (payload: CodexProposeEditPayload) => Promise<CodexProposeEditResult>;
  codexInterpretMath: (payload: CodexInterpretMathPayload) => Promise<CodexInterpretMathResult>;
  codexRuntimeInfo: () => Promise<CodexRuntimeInfo>;
  // Local Audio Recording & Whisper Transcription
  saveAudioRecording: (payload: SaveRecordingPayload) => Promise<SaveRecordingResult>;
  listAudioRecordings: () => Promise<ListRecordingsResult>;
  readAudioRecording: (payload: ReadRecordingPayload) => Promise<ReadRecordingResult>;
  transcribeAudio: (payload: TranscribePayload) => Promise<TranscribeResult>;
}

const bridge: MushinBridge = {
  platform: process.platform,
  openVaultFolder: () => ipcRenderer.invoke('vault:open-folder'),
  loadVaultFolder: (folderPath) => ipcRenderer.invoke('vault:load-folder', folderPath),
  onVaultExternalChange: (listener) => {
    const handler = (
      _event: IpcRendererEvent,
      payload: { folderPath: string; name: string; files: VaultNoteFile[] }
    ) => {
      listener(payload);
    };
    ipcRenderer.on('vault:external-change', handler);
    return () => {
      ipcRenderer.removeListener('vault:external-change', handler);
    };
  },
  writeNoteFile: (filePath, content) => ipcRenderer.invoke('vault:write-file', filePath, content),
  createNoteFile: (vaultPath, folder, title, content) =>
    ipcRenderer.invoke('vault:create-file', vaultPath, folder, title, content),
  createVaultFolder: (vaultPath, folderName) =>
    ipcRenderer.invoke('vault:create-folder', vaultPath, folderName),
  moveNoteFile: (vaultPath, oldFilePath, targetFolder) =>
    ipcRenderer.invoke('vault:move-file', vaultPath, oldFilePath, targetFolder),
  saveVaultAsset: (vaultPath, base64Data, mimeType) =>
    ipcRenderer.invoke('vault:save-asset', vaultPath, base64Data, mimeType),
  renameNoteFile: (oldFilePath, newTitle) => ipcRenderer.invoke('vault:rename-file', oldFilePath, newTitle),
  deleteNoteFile: (filePath) => ipcRenderer.invoke('vault:delete-file', filePath),
  pickAttachment: () => ipcRenderer.invoke('vault:pick-attachment'),
  exportPortableHtml: (suggestedName, htmlContent) =>
    ipcRenderer.invoke('export:portable-html', suggestedName, htmlContent),
  exportPdf: (suggestedName) => ipcRenderer.invoke('export:pdf', suggestedName),
  exportTextFile: (suggestedName, content, filterName, extension) =>
    ipcRenderer.invoke('export:text-file', suggestedName, content, filterName, extension),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),

  indexRebuild: (payload) => ipcRenderer.invoke('index:rebuild', payload),
  indexSearch: (payload, options) => ipcRenderer.invoke('index:search', payload, options),

  codexStatus: () => ipcRenderer.invoke('codex:status'),
  codexAsk: (payload) => ipcRenderer.invoke('codex:ask', payload),
  codexLogin: () => ipcRenderer.invoke('codex:login'),
  codexStream: (payload) => ipcRenderer.invoke('codex:stream', payload),
  codexCancel: (requestId) => ipcRenderer.invoke('codex:cancel', requestId),
  onCodexStreamEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, data: CodexStreamEvent) => {
      listener(data);
    };
    ipcRenderer.on('codex:stream-event', handler);
    return () => {
      ipcRenderer.removeListener('codex:stream-event', handler);
    };
  },
  codexGeneratePractice: (payload) => ipcRenderer.invoke('codex:generate-practice', payload),
  codexProposeNoteEdit: (payload) => ipcRenderer.invoke('codex:propose-note-edit', payload),
  codexInterpretMath: (payload) => ipcRenderer.invoke('codex:interpret-math', payload),
  codexRuntimeInfo: () => ipcRenderer.invoke('codex:runtime-info'),

  saveAudioRecording: (payload) => ipcRenderer.invoke('audio:save-recording', payload),
  listAudioRecordings: () => ipcRenderer.invoke('audio:list-recordings'),
  readAudioRecording: (payload) => ipcRenderer.invoke('audio:read-recording', payload),
  transcribeAudio: (payload) => ipcRenderer.invoke('audio:transcribe', payload),
};

contextBridge.exposeInMainWorld('mushin', bridge);
