import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { registerVaultIndexIpc } from './vaultIndex';
import {
  registerCodexAgentIpc,
  shutdownCodexAgent,
  warmupCodexAgent,
} from './codexAgent';
import { registerAudioIpc } from './audioEngine';

const APP_NAME = 'Mushin';
app.setName(APP_NAME);
if (process.platform === 'win32') {
  app.setAppUserModelId('org.mushin.workspace');
}

let mainWindow: BrowserWindow | null = null;
let activeVaultWatcher: fsSync.FSWatcher | null = null;
let vaultWatchDebounce: NodeJS.Timeout | null = null;
let lastInternalWriteAt = 0;

function stopVaultWatcher() {
  if (vaultWatchDebounce) {
    clearTimeout(vaultWatchDebounce);
    vaultWatchDebounce = null;
  }
  if (activeVaultWatcher) {
    try {
      activeVaultWatcher.close();
    } catch {
      // ignore
    }
    activeVaultWatcher = null;
  }
}

function startVaultWatcher(folderPath: string) {
  stopVaultWatcher();
  if (!folderPath || !fsSync.existsSync(folderPath)) return;
  try {
    activeVaultWatcher = fsSync.watch(
      folderPath,
      { recursive: process.platform === 'darwin' || process.platform === 'win32' },
      (_eventType, filename) => {
        if (!filename || !filename.endsWith('.md')) return;
        // Ignore our own writes within 600ms
        if (Date.now() - lastInternalWriteAt < 600) return;
        if (vaultWatchDebounce) clearTimeout(vaultWatchDebounce);
        vaultWatchDebounce = setTimeout(async () => {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          const files = await scanMarkdownFiles(folderPath).catch(() => null);
          if (files && files.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('vault:external-change', {
              folderPath,
              name: path.basename(folderPath),
              files,
            });
          }
        }, 450);
      }
    );
  } catch {
    // non-fatal on platforms where recursive watch is unsupported
  }
}

function resolveAppIconPath(): string | null {
  const candidates = [
    path.join(__dirname, '../public/icon.png'),
    path.join(__dirname, '../dist/icon.png'),
  ];
  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) return candidate;
  }
  return null;
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: APP_NAME,
            submenu: [
              { role: 'about' as const, label: `About ${APP_NAME}` },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const, label: `Hide ${APP_NAME}` },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const, label: `Quit ${APP_NAME}` },
            ],
          },
        ]
      : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function resolveCodexBinary(): string | null {
  const candidates = [
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
    '/opt/homebrew/bin/codex',
    '/usr/local/bin/codex',
  ];
  for (const c of candidates) {
    if (fsSync.existsSync(c)) return c;
  }
  return 'codex';
}

function createWindow() {
  const iconPath = resolveAppIconPath();
  const icon = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();

  mainWindow = new BrowserWindow({
    title: APP_NAME,
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#08090a',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 15 } : undefined,
    show: false,
    icon: icon.isEmpty() ? undefined : icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const devOrigin = devUrl ? new URL(devUrl).origin : null;
    const isAllowed =
      targetUrl.startsWith('file://') ||
      (devOrigin !== null && targetUrl.startsWith(devOrigin));
    if (!isAllowed) {
      event.preventDefault();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  app.setName(APP_NAME);
  const iconPath = resolveAppIconPath();
  if (iconPath) {
    const dockIcon = nativeImage.createFromPath(iconPath);
    if (!dockIcon.isEmpty() && process.platform === 'darwin' && app.dock) {
      app.dock.setIcon(dockIcon);
    }
    app.setAboutPanelOptions({
      applicationName: APP_NAME,
      applicationVersion: app.getVersion(),
      copyright: '© 2026 Mushin Contributors (Apache 2.0)',
      iconPath,
    });
  }
  buildAppMenu();
  createWindow();
  void warmupCodexAgent();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  stopVaultWatcher();
  shutdownCodexAgent();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── Secure Vault & Export IPC ──────────────────────────────────────────

async function writeFileAtomic(filePath: string, content: string): Promise<void> {
  lastInternalWriteAt = Date.now();
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, content, 'utf8');
  await fs.rename(tmpPath, filePath);
}

let activeVaultRoot: string | null = null;

function canonicalizePath(p: string): string {
  const resolved = path.resolve(p);
  try {
    return fsSync.realpathSync(resolved);
  } catch {
    const parent = path.dirname(resolved);
    if (parent === resolved) return resolved;
    return path.join(canonicalizePath(parent), path.basename(resolved));
  }
}

function isInsideRoot(rootPath: string, candidatePath: string): boolean {
  const root = canonicalizePath(rootPath);
  const candidate = canonicalizePath(candidatePath);
  return candidate === root || candidate.startsWith(root + path.sep);
}

ipcMain.handle('vault:open-folder', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open Obsidian Vault or Local Markdown Folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const folderPath = path.resolve(result.filePaths[0]);
  activeVaultRoot = folderPath;
  const files = await scanMarkdownFiles(folderPath);
  startVaultWatcher(folderPath);
  return { folderPath, name: path.basename(folderPath), files };
});

ipcMain.handle('vault:load-folder', async (_evt, folderPath: string) => {
  if (!folderPath || !fsSync.existsSync(folderPath)) return null;
  const resolved = path.resolve(folderPath);
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat?.isDirectory()) return null;
  activeVaultRoot = resolved;
  const files = await scanMarkdownFiles(resolved);
  startVaultWatcher(resolved);
  return { folderPath: resolved, name: path.basename(resolved), files };
});

async function scanMarkdownFiles(
  rootDir: string,
  relDir = '',
  depth = 0,
  counter = { count: 0 }
): Promise<Array<{ id: string; title: string; folder: string; filePath: string; content: string }>> {
  if (depth > 6 || counter.count >= 2500) return [];
  const entries = await fs.readdir(path.join(rootDir, relDir), { withFileTypes: true });
  const results: Array<{ id: string; title: string; folder: string; filePath: string; content: string }> = [];

  for (const entry of entries) {
    if (counter.count >= 2500) break;
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'assets') continue;
    const full = path.join(rootDir, relDir, entry.name);
    if (entry.isDirectory()) {
      const nested = await scanMarkdownFiles(rootDir, path.join(relDir, entry.name), depth + 1, counter);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const content = await fs.readFile(full, 'utf8');
      counter.count += 1;
      results.push({
        id: full,
        title: entry.name.replace(/\.md$/i, ''),
        folder: relDir || 'Vault Root',
        filePath: full,
        content,
      });
    }
  }
  return results;
}

ipcMain.handle('vault:write-file', async (_evt, filePath: string, content: string) => {
  if (!filePath || !filePath.endsWith('.md')) return { ok: false };
  if (!activeVaultRoot || !isInsideRoot(activeVaultRoot, filePath)) {
    return { ok: false, error: 'Refused to write outside the active vault.' };
  }
  await writeFileAtomic(path.resolve(filePath), content);
  return { ok: true };
});

ipcMain.handle(
  'vault:create-file',
  async (_evt, vaultPath: string, folder: string, title: string, content: string) => {
    if (!vaultPath || !title.trim()) return { ok: false };
    const root = activeVaultRoot && isInsideRoot(activeVaultRoot, vaultPath) ? path.resolve(vaultPath) : activeVaultRoot;
    if (!root) return { ok: false };
    const safeTitle = title.replace(/[/\\:*?"<>|]/g, '-').trim() || 'Untitled';
    const targetDir =
      folder && folder !== 'Vault Root' && folder !== 'Inbox'
        ? path.resolve(root, folder)
        : root;
    if (!isInsideRoot(root, targetDir)) return { ok: false };
    await fs.mkdir(targetDir, { recursive: true });
    let filePath = path.join(targetDir, `${safeTitle}.md`);
    let counter = 1;
    while (fsSync.existsSync(filePath)) {
      filePath = path.join(targetDir, `${safeTitle} ${counter++}.md`);
    }
    await writeFileAtomic(filePath, content);
    return { ok: true, filePath, title: path.basename(filePath, '.md') };
  }
);

ipcMain.handle('vault:create-folder', async (_evt, vaultPath: string, folderName: string) => {
  if (!vaultPath || !folderName.trim()) return { ok: false };
  const root = activeVaultRoot && isInsideRoot(activeVaultRoot, vaultPath) ? path.resolve(vaultPath) : activeVaultRoot;
  if (!root) return { ok: false };
  const safeFolder = folderName.replace(/[\\:*?"<>|]/g, '-').replace(/^\.+/, '').trim();
  if (!safeFolder) return { ok: false };
  const targetDir = path.resolve(root, safeFolder);
  if (!isInsideRoot(root, targetDir)) return { ok: false };
  await fs.mkdir(targetDir, { recursive: true });
  return { ok: true, folder: safeFolder };
});

ipcMain.handle(
  'vault:move-file',
  async (_evt, vaultPath: string, oldFilePath: string, targetFolder: string) => {
    if (!vaultPath || !oldFilePath || !oldFilePath.endsWith('.md')) return { ok: false };
    const rootResolved = activeVaultRoot && isInsideRoot(activeVaultRoot, vaultPath) ? path.resolve(vaultPath) : activeVaultRoot;
    if (!rootResolved || !isInsideRoot(rootResolved, oldFilePath)) return { ok: false };
    const targetDir =
      targetFolder && targetFolder !== 'Vault Root' && targetFolder !== 'Inbox'
        ? path.resolve(rootResolved, targetFolder)
        : rootResolved;
    if (!isInsideRoot(rootResolved, targetDir)) return { ok: false };
    await fs.mkdir(targetDir, { recursive: true });
    const baseName = path.basename(oldFilePath);
    const newFilePath = path.join(targetDir, baseName);
    if (newFilePath === path.resolve(oldFilePath)) return { ok: true, filePath: oldFilePath };
    if (fsSync.existsSync(newFilePath)) {
      return { ok: false, error: 'A note with that name already exists in the target folder.' };
    }
    await fs.rename(path.resolve(oldFilePath), newFilePath);
    return { ok: true, filePath: newFilePath };
  }
);

ipcMain.handle(
  'vault:save-asset',
  async (_evt, vaultPath: string | null, base64Data: string, mimeType: string) => {
    const extMap: Record<string, string> = {
      'image/png': '.png',
      'image/jpeg': '.jpg',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    const safeMime = mimeType in extMap ? mimeType : 'image/png';
    const ext = extMap[safeMime];
    if (base64Data.length > 28 * 1024 * 1024) {
      return { ok: false, error: 'Pasted image exceeds 20 MB limit.' };
    }
    const dataUrl = `data:${safeMime};base64,${base64Data}`;
    if (!vaultPath) {
      return { ok: true, dataUrl, relativePath: '' };
    }
    const root = activeVaultRoot && isInsideRoot(activeVaultRoot, vaultPath) ? path.resolve(vaultPath) : activeVaultRoot;
    if (!root) return { ok: false };
    const assetsDir = path.resolve(root, 'assets');
    if (!isInsideRoot(root, assetsDir)) return { ok: false };
    await fs.mkdir(assetsDir, { recursive: true });
    const filename = `paste-${Date.now()}${ext}`;
    const fullPath = path.join(assetsDir, filename);
    await fs.writeFile(fullPath, Buffer.from(base64Data, 'base64'));
    return { ok: true, filePath: fullPath, relativePath: `assets/${filename}`, dataUrl };
  }
);

ipcMain.handle('vault:rename-file', async (_evt, oldFilePath: string, newTitle: string) => {
  if (!oldFilePath || !oldFilePath.endsWith('.md') || !newTitle.trim()) return { ok: false };
  if (!activeVaultRoot || !isInsideRoot(activeVaultRoot, oldFilePath)) {
    return { ok: false, error: 'Refused to rename outside the active vault.' };
  }
  const safeTitle = newTitle.replace(/[/\\:*?"<>|]/g, '-').trim();
  if (!safeTitle) return { ok: false };
  const dir = path.dirname(path.resolve(oldFilePath));
  const newFilePath = path.join(dir, `${safeTitle}.md`);
  if (!isInsideRoot(activeVaultRoot, newFilePath)) return { ok: false };
  if (newFilePath === path.resolve(oldFilePath)) return { ok: true, filePath: oldFilePath, title: safeTitle };
  if (fsSync.existsSync(newFilePath)) return { ok: false, error: 'A note with that name already exists.' };
  await fs.rename(path.resolve(oldFilePath), newFilePath);
  return { ok: true, filePath: newFilePath, title: safeTitle };
});

ipcMain.handle('vault:delete-file', async (_evt, filePath: string) => {
  if (!filePath || !filePath.endsWith('.md')) return { ok: false };
  if (!activeVaultRoot || !isInsideRoot(activeVaultRoot, filePath)) {
    return { ok: false, error: 'Refused to delete outside the active vault.' };
  }
  await fs.unlink(path.resolve(filePath));
  return { ok: true };
});

ipcMain.handle('vault:pick-attachment', async () => {
  if (!mainWindow) return { ok: false };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Attach PDF or Image Reference',
    properties: ['openFile'],
    filters: [
      { name: 'PDF & Images', extensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'svg'] },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) return { ok: false };
  const filePath = result.filePaths[0];
  const stat = await fs.stat(filePath);
  if (stat.size > 15 * 1024 * 1024) {
    return { ok: false, error: 'Attachment exceeds 15 MB limit.' };
  }
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
  };
  const mimeType = mimeMap[ext] || 'application/octet-stream';
  const buf = await fs.readFile(filePath);
  const dataUrl = `data:${mimeType};base64,${buf.toString('base64')}`;
  return {
    ok: true,
    name: path.basename(filePath),
    mimeType,
    kind: ext === '.pdf' ? 'pdf' : 'image',
    dataUrl,
  };
});

ipcMain.handle('export:portable-html', async (_evt, suggestedName: string, htmlContent: string) => {
  if (!mainWindow) return { ok: false };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Portable Interactive HTML',
    defaultPath: suggestedName,
    filters: [{ name: 'Interactive HTML', extensions: ['html'] }],
  });
  if (result.canceled || !result.filePath) return { ok: false };
  await fs.writeFile(result.filePath, htmlContent, 'utf8');
  shell.showItemInFolder(result.filePath);
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('export:pdf', async (_evt, suggestedName: string) => {
  if (!mainWindow) return { ok: false };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Print-Ready PDF',
    defaultPath: suggestedName.endsWith('.pdf') ? suggestedName : `${suggestedName}.pdf`,
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePath) return { ok: false };
  const pdfBuffer = await mainWindow.webContents.printToPDF({
    printBackground: true,
    pageSize: 'Letter',
    margins: { top: 0.5, bottom: 0.5, left: 0.55, right: 0.55 },
  });
  await fs.writeFile(result.filePath, pdfBuffer);
  shell.showItemInFolder(result.filePath);
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle(
  'export:text-file',
  async (_evt, suggestedName: string, content: string, filterName: string, extension: string) => {
    if (!mainWindow) return { ok: false };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: `Export ${filterName}`,
      defaultPath: suggestedName,
      filters: [{ name: filterName, extensions: [extension] }],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    await fs.writeFile(result.filePath, content, 'utf8');
    shell.showItemInFolder(result.filePath);
    return { ok: true, filePath: result.filePath };
  }
);

ipcMain.handle('app:open-external', async (_evt, url: string) => {
  if (url.startsWith('https://')) {
    await shell.openExternal(url);
  }
});

// ─── Official Local Codex CLI IPC ───────────────────────────────────────

ipcMain.handle('codex:status', async () => {
  const bin = resolveCodexBinary();
  if (!bin) return { available: false, version: '', loggedIn: false };

  return new Promise((resolve) => {
    execFile(bin, ['--version'], { timeout: 4000 }, (err, stdout) => {
      if (err) {
        resolve({ available: false, version: '', loggedIn: false });
        return;
      }
      const authExists = fsSync.existsSync(path.join(os.homedir(), '.codex', 'auth.json'));
      resolve({
        available: true,
        version: stdout.trim(),
        loggedIn: authExists,
      });
    });
  });
});

ipcMain.handle(
  'codex:ask',
  async (
    _evt,
    payload: {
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
  ) => {
    const startedAt = Date.now();
    const fullPrompt = [
      `You are an AI study assistant operating inside Mushin, a local-first STEM knowledge workspace.`,
      `Keep your response concise, accurate, and grounded in the supplied note(s) below. Use clean Markdown and LaTeX ($...$ or $$...$$) where helpful.`,
      ``,
      `Source Title: ${payload.noteTitle}`,
      `---`,
      payload.noteContent.slice(0, 12000),
      `---`,
      `User Request: ${payload.prompt}`,
    ].join('\n');

    // 1. OpenAI-compatible API key route (OpenAI / OpenRouter / Gemini / Anthropic proxy)
    if (payload.provider === 'api' && payload.apiKey?.trim()) {
      const baseUrl = (payload.apiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      if (!baseUrl.startsWith('https://') && !baseUrl.startsWith('http://127.0.0.1') && !baseUrl.startsWith('http://localhost')) {
        return { ok: false, error: 'API Base URL must use https:// or localhost.' };
      }
      try {
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${payload.apiKey.trim()}`,
          },
          body: JSON.stringify({
            model: payload.apiModel?.trim() || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: 'You are a rigorous STEM research and study assistant.' },
              { role: 'user', content: fullPrompt },
            ],
            temperature: 0.3,
          }),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => res.statusText);
          return { ok: false, error: `API error (${res.status}): ${errText.slice(0, 200)}` };
        }
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { ok: true, text, elapsedMs: Date.now() - startedAt };
        return { ok: false, error: 'Empty response from API provider.' };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'API request failed.' };
      }
    }

    // 2. Local Ollama route (100% offline)
    if (payload.provider === 'ollama') {
      try {
        const tagsRes = await fetch('http://127.0.0.1:11434/api/tags');
        if (!tagsRes.ok) {
          return { ok: false, error: 'Ollama is not running on http://127.0.0.1:11434.' };
        }
        const tags = (await tagsRes.json()) as { models?: Array<{ name?: string }> };
        const modelName = payload.apiModel?.trim() || tags.models?.[0]?.name || 'qwen2.5-math:1.5b';
        const genRes = await fetch('http://127.0.0.1:11434/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelName,
            prompt: fullPrompt,
            stream: false,
            keep_alive: '30m',
          }),
        });
        if (!genRes.ok) {
          return { ok: false, error: `Ollama error (${genRes.status})` };
        }
        const data = (await genRes.json()) as { response?: string };
        if (data.response?.trim()) {
          return { ok: true, text: data.response.trim(), elapsedMs: Date.now() - startedAt };
        }
        return { ok: false, error: 'Empty response from Ollama.' };
      } catch {
        return { ok: false, error: 'Unable to connect to local Ollama at 127.0.0.1:11434.' };
      }
    }

    // 3. Default: Official Local Codex CLI
    const bin = resolveCodexBinary();
    if (!bin) {
      return { ok: false, error: 'Codex CLI not found on this machine.' };
    }

    const tmpFile = path.join(os.tmpdir(), `mushin-codex-${Date.now()}.txt`);
    const args = [
      'exec',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--ephemeral',
      '-m',
      payload.model,
      '-c',
      `model_reasoning_effort="${payload.effort}"`,
      '-o',
      tmpFile,
      fullPrompt,
    ];

    return new Promise((resolve) => {
      const child = spawn(bin, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: process.env,
      });

      let stderr = '';
      let stdout = '';
      child.stdout.on('data', (d) => {
        stdout += d.toString();
      });
      child.stderr.on('data', (d) => {
        stderr += d.toString();
      });

      child.on('close', async (code) => {
        const elapsedMs = Date.now() - startedAt;
        try {
          const text = await fs.readFile(tmpFile, 'utf8');
          await fs.unlink(tmpFile).catch(() => {});
          if (text.trim()) {
            resolve({ ok: true, text: text.trim(), elapsedMs });
            return;
          }
        } catch {
          // fall through to stdout/stderr
        }

        if (code === 0 && stdout.trim()) {
          resolve({ ok: true, text: stdout.trim(), elapsedMs });
        } else {
          resolve({
            ok: false,
            error: stderr.trim() || `Codex exited with code ${code}`,
            elapsedMs,
          });
        }
      });

      child.on('error', (err) => {
        resolve({ ok: false, error: err.message, elapsedMs: Date.now() - startedAt });
      });
    });
  }
);

ipcMain.handle('codex:login', async () => {
  const bin = resolveCodexBinary();
  if (!bin) return { ok: false };
  spawn(bin, ['login'], { detached: true, stdio: 'ignore' }).unref();
  return { ok: true };
});

// ─── Modular Workspace IPC Engines (Vault Index, Codex Agent, Audio) ────
registerVaultIndexIpc(ipcMain);
registerCodexAgentIpc(ipcMain, () => mainWindow);
registerAudioIpc(ipcMain);
