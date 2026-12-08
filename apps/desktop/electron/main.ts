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
  shutdownCodexAgent();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── Secure Vault & Export IPC ──────────────────────────────────────────

ipcMain.handle('vault:open-folder', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open Obsidian Vault or Local Markdown Folder',
    properties: ['openDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const folderPath = result.filePaths[0];
  const files = await scanMarkdownFiles(folderPath);
  return { folderPath, name: path.basename(folderPath), files };
});

async function scanMarkdownFiles(
  rootDir: string,
  relDir = '',
  depth = 0
): Promise<Array<{ id: string; title: string; folder: string; filePath: string; content: string }>> {
  if (depth > 3) return [];
  const entries = await fs.readdir(path.join(rootDir, relDir), { withFileTypes: true });
  const results: Array<{ id: string; title: string; folder: string; filePath: string; content: string }> = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(rootDir, relDir, entry.name);
    if (entry.isDirectory()) {
      const nested = await scanMarkdownFiles(rootDir, path.join(relDir, entry.name), depth + 1);
      results.push(...nested);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const content = await fs.readFile(full, 'utf8');
      results.push({
        id: full,
        title: entry.name.replace(/\.md$/i, ''),
        folder: relDir || 'Vault Root',
        filePath: full,
        content,
      });
      if (results.length >= 80) break;
    }
  }
  return results;
}

ipcMain.handle('vault:write-file', async (_evt, filePath: string, content: string) => {
  if (!filePath || !filePath.endsWith('.md')) return { ok: false };
  await fs.writeFile(filePath, content, 'utf8');
  return { ok: true };
});

ipcMain.handle(
  'vault:create-file',
  async (_evt, vaultPath: string, folder: string, title: string, content: string) => {
    if (!vaultPath || !title.trim()) return { ok: false };
    const safeTitle = title.replace(/[/\\:*?"<>|]/g, '-').trim() || 'Untitled';
    const targetDir =
      folder && folder !== 'Vault Root' && folder !== 'Inbox'
        ? path.resolve(vaultPath, folder)
        : path.resolve(vaultPath);
    if (!targetDir.startsWith(path.resolve(vaultPath))) return { ok: false };
    await fs.mkdir(targetDir, { recursive: true });
    let filePath = path.join(targetDir, `${safeTitle}.md`);
    let counter = 1;
    while (fsSync.existsSync(filePath)) {
      filePath = path.join(targetDir, `${safeTitle} ${counter++}.md`);
    }
    await fs.writeFile(filePath, content, 'utf8');
    return { ok: true, filePath, title: path.basename(filePath, '.md') };
  }
);

ipcMain.handle('vault:rename-file', async (_evt, oldFilePath: string, newTitle: string) => {
  if (!oldFilePath || !oldFilePath.endsWith('.md') || !newTitle.trim()) return { ok: false };
  const safeTitle = newTitle.replace(/[/\\:*?"<>|]/g, '-').trim();
  if (!safeTitle) return { ok: false };
  const dir = path.dirname(oldFilePath);
  const newFilePath = path.join(dir, `${safeTitle}.md`);
  if (newFilePath === oldFilePath) return { ok: true, filePath: oldFilePath, title: safeTitle };
  if (fsSync.existsSync(newFilePath)) return { ok: false, error: 'A note with that name already exists.' };
  await fs.rename(oldFilePath, newFilePath);
  return { ok: true, filePath: newFilePath, title: safeTitle };
});

ipcMain.handle('vault:delete-file', async (_evt, filePath: string) => {
  if (!filePath || !filePath.endsWith('.md')) return { ok: false };
  await fs.unlink(filePath);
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
    payload: { prompt: string; noteTitle: string; noteContent: string; model: string; effort: string }
  ) => {
    const bin = resolveCodexBinary();
    if (!bin) {
      return { ok: false, error: 'Codex CLI not found on this machine.' };
    }

    const tmpFile = path.join(os.tmpdir(), `mushin-codex-${Date.now()}.txt`);
    const fullPrompt = [
      `You are Codex operating inside Mushin, a local-first STEM knowledge workspace.`,
      `Keep your response concise, accurate, and grounded in the active note below. Use clean Markdown and LaTeX ($...$ or $$...$$) where helpful.`,
      ``,
      `Active Note Title: ${payload.noteTitle}`,
      `---`,
      payload.noteContent.slice(0, 6000),
      `---`,
      `User Request: ${payload.prompt}`,
    ].join('\n');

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

    const startedAt = Date.now();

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
