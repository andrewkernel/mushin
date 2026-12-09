/**
 * SPEC-047 · Deterministic Finite Automaton (DFA) Simulator.
 * Pure, zero-eval execution trace for CS Theory of Computation.
 */

export interface DfaSpec {
  id: string;
  name: string;
  description: string;
  states: string[];
  alphabet: string[];
  start: string;
  accept: string[];
  transitions: Record<string, Record<string, string>>;
}

export const DFA_PRESETS: DfaSpec[] = [
  {
    id: 'even-zeros',
    name: 'Even Number of 0s',
    description: 'Accepts binary strings containing an even number of 0s.',
    states: ['q0', 'q1'],
    alphabet: ['0', '1'],
    start: 'q0',
    accept: ['q0'],
    transitions: {
      q0: { '0': 'q1', '1': 'q0' },
      q1: { '0': 'q0', '1': 'q1' },
    },
  },
  {
    id: 'ends-01',
    name: 'Ends with "01"',
    description: 'Accepts binary strings whose last two symbols are 01.',
    states: ['q0', 'q1', 'q2'],
    alphabet: ['0', '1'],
    start: 'q0',
    accept: ['q2'],
    transitions: {
      q0: { '0': 'q1', '1': 'q0' },
      q1: { '0': 'q1', '1': 'q2' },
      q2: { '0': 'q1', '1': 'q0' },
    },
  },
  {
    id: 'div-3',
    name: 'Binary Multiple of 3',
    description: 'Accepts binary integers divisible by 3 (mod 3 remainder states).',
    states: ['r0', 'r1', 'r2'],
    alphabet: ['0', '1'],
    start: 'r0',
    accept: ['r0'],
    transitions: {
      r0: { '0': 'r0', '1': 'r1' },
      r1: { '0': 'r2', '1': 'r0' },
      r2: { '0': 'r1', '1': 'r2' },
    },
  },
];

export interface DfaTraceStep {
  step: number;
  symbol: string | null;
  state: string;
}

export function runDfa(dfa: DfaSpec, input: string): {
  accepted: boolean;
  finalState: string;
  trace: DfaTraceStep[];
  invalidSymbol?: string;
} {
  let state = dfa.start;
  const trace: DfaTraceStep[] = [{ step: 0, symbol: null, state }];

  for (let i = 0; i < input.length; i++) {
    const sym = input[i];
    const next = dfa.transitions[state]?.[sym];
    if (!next) {
      return { accepted: false, finalState: state, trace, invalidSymbol: sym };
    }
    state = next;
    trace.push({ step: i + 1, symbol: sym, state });
  }

  return {
    accepted: dfa.accept.includes(state),
    finalState: state,
    trace,
  };
}
