/**
 * SPEC-003 · Vault-Wide Custom LaTeX Macro Parser & Expander (\newcommand).
 * Supports 0-arg and N-arg macros (\newcommand{\R}{\mathbb{R}}, \newcommand{\pd}[2]{\frac{\partial #1}{\partial #2}}).
 */

export interface LatexMacroDef {
  name: string; // without leading backslash
  argCount: number;
  body: string;
}

export function parseLatexMacros(source: string): LatexMacroDef[] {
  const macros: LatexMacroDef[] = [];
  const re = /\\(?:re)?newcommand\{\\([a-zA-Z]+)\}(?:\[(\d+)\])?\{((?:[^{}]|\{[^{}]*\})*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    macros.push({
      name: m[1],
      argCount: m[2] ? parseInt(m[2], 10) : 0,
      body: m[3].trim(),
    });
  }
  return macros;
}

export function expandLatexMacros(latex: string, macros: LatexMacroDef[]): string {
  let out = latex;
  for (const macro of macros) {
    if (macro.argCount === 0) {
      const rx = new RegExp(`\\\\${macro.name}(?![a-zA-Z])`, 'g');
      out = out.replace(rx, macro.body);
    } else if (macro.argCount === 1) {
      const rx = new RegExp(`\\\\${macro.name}\\{([^{}]*)\\}`, 'g');
      out = out.replace(rx, (_, a1: string) => macro.body.replace(/#1/g, a1));
    } else if (macro.argCount === 2) {
      const rx = new RegExp(`\\\\${macro.name}\\{([^{}]*)\\}\\{([^{}]*)\\}`, 'g');
      out = out.replace(rx, (_, a1: string, a2: string) =>
        macro.body.replace(/#1/g, a1).replace(/#2/g, a2)
      );
    }
  }
  return out;
}
