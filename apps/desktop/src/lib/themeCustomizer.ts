import type { ThemeDefinition } from './themes';

export interface ThemeCustomizations {
  accentOverride: string | null;
  editorFontSize: number; // 13..19
  editorMaxWidth: number; // 620 | 720 | 860
  customCss: string;
}

export interface PortableThemePackage {
  schema: 'mushin-theme-v1';
  name: string;
  baseThemeId: string;
  useSerifHeadings: boolean;
  customizations: ThemeCustomizations;
}

/**
 * Strips external resource loaders (@import, url(http://...), url(https://...))
 * from untrusted community/user CSS snippets so themes remain strictly local-first.
 */
export function sanitizeCustomCss(rawCss: string): { css: string; blockedCount: number } {
  let blockedCount = 0;
  let css = rawCss.replace(/@import\s+[^;]+;?/gi, () => {
    blockedCount++;
    return '/* blocked external @import */';
  });
  css = css.replace(/url\(\s*(['"]?)\s*(?:https?:|\/\/)[^)]+\)/gi, () => {
    blockedCount++;
    return 'none /* blocked external url() */';
  });
  return { css, blockedCount };
}

export function applyThemeCustomizations(
  baseTheme: ThemeDefinition,
  custom: ThemeCustomizations
) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const accent = custom.accentOverride && /^#[0-9a-fA-F]{6}$/.test(custom.accentOverride)
    ? custom.accentOverride
    : baseTheme.tokens.accent;
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-hover', accent);
  root.style.setProperty('--editor-font-size', `${Math.min(19, Math.max(13, custom.editorFontSize))}px`);
  root.style.setProperty('--editor-max-width', `${Math.min(920, Math.max(580, custom.editorMaxWidth))}px`);

  const styleId = 'mushin-custom-css-snippet';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  const { css } = sanitizeCustomCss(custom.customCss || '');
  styleEl.textContent = css;
}

export function serializeThemePackage(
  name: string,
  baseThemeId: string,
  useSerifHeadings: boolean,
  customizations: ThemeCustomizations
): string {
  const pkg: PortableThemePackage = {
    schema: 'mushin-theme-v1',
    name,
    baseThemeId,
    useSerifHeadings,
    customizations,
  };
  return JSON.stringify(pkg, null, 2);
}

export function parseThemePackage(rawJson: string): { pkg: PortableThemePackage | null; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<PortableThemePackage>;
    if (parsed.schema !== 'mushin-theme-v1' || !parsed.baseThemeId || !parsed.customizations) {
      return { pkg: null, error: 'Invalid Mushin theme JSON (expected schema: "mushin-theme-v1").' };
    }
    const c = parsed.customizations;
    return {
      pkg: {
        schema: 'mushin-theme-v1',
        name: typeof parsed.name === 'string' ? parsed.name : 'Imported Theme',
        baseThemeId: parsed.baseThemeId,
        useSerifHeadings: Boolean(parsed.useSerifHeadings),
        customizations: {
          accentOverride:
            typeof c.accentOverride === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.accentOverride)
              ? c.accentOverride
              : null,
          editorFontSize:
            typeof c.editorFontSize === 'number' ? Math.min(19, Math.max(13, c.editorFontSize)) : 15,
          editorMaxWidth:
            typeof c.editorMaxWidth === 'number' ? Math.min(920, Math.max(580, c.editorMaxWidth)) : 720,
          customCss: typeof c.customCss === 'string' ? c.customCss : '',
        },
      },
    };
  } catch {
    return { pkg: null, error: 'Malformed JSON.' };
  }
}
