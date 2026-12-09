export interface StemNoteTemplate {
  id: string;
  name: string;
  folder: string;
  description: string;
  content: string;
}

export const STEM_NOTE_TEMPLATES: StemNoteTemplate[] = [
  {
    id: 'lecture',
    name: 'STEM Lecture Note',
    folder: 'Lectures',
    description: 'Structured lecture note with key equations, intuition, and exam questions',
    content: `# Lecture Topic

**Course:** \`Course ID\` · **Date:** ${new Date().toLocaleDateString()}

## Core Definitions & Equations

$$f(x) = \\text{write key equation here}$$

## Geometric / Physical Intuition

- What does this represent conceptually?
- Limiting cases & boundary conditions:

## Worked Example

1. State known variables and units.
2. Apply governing equation.
3. Verify dimensional consistency.

## Open Questions for Office Hours

- [ ] Question 1
`,
  },
  {
    id: 'pset',
    name: 'Problem Set (PSet)',
    folder: 'Problem Sets',
    description: 'Problem-set template with live Compute Cell verification',
    content: `# Problem Set #

## Problem 1

**Given:**

- Variable definitions & assumptions

**Derivation:**

$$\\text{Step 1} \\implies \\text{Result}$$

**Numerical Verification:**

:::artifact compute

## Checklist

- [ ] Verified units and significant figures
- [ ] Checked limiting cases
`,
  },
  {
    id: 'lab',
    name: 'Lab Report',
    folder: 'Labs',
    description: 'Experimental apparatus, data table, error analysis, and conclusions',
    content: `# Lab Report — Experiment Title

## Objective & Hypothesis

State the physical quantity measured and theoretical prediction.

## Experimental Data

\`\`\`markdown
| Trial | Input (x) | Measured (y) | Uncertainty (±) |
| --- | --- | --- | --- |
| 1 | 0.0 | 0.00 | 0.05 |
| 2 | 1.0 | 2.04 | 0.05 |
\`\`\`

## Data Analysis & Verification

:::artifact compute

## Error Analysis & Conclusions

- Systematic vs. random error sources
- Agreement with theory within experimental uncertainty
`,
  },
  {
    id: 'cheatsheet',
    name: 'Exam Formula Cheat Sheet',
    folder: 'Exam Prep',
    description: 'High-density 1-page printable formula sheet (use ⌘P for PDF)',
    content: `# Exam Formula Cheat Sheet

## Core Identities

$$A = U \\Sigma V^T$$

## Common Pitfalls & Edge Cases

- Always verify domain assumptions before applying a theorem.
- Check dimensions / matrix shapes ($m \\times n$) at every step.

## Rapid Self-Check

- [ ] Can derive each core formula from first principles
- [ ] Reviewed past exam edge cases
`,
  },
];
