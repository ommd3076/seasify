export type PDAToken = 'r' | 'h' | 'f';
export type PDAAlias = 'Rise' | 'Hold' | 'Fall';
export type PDAStateId = 'q0' | 'q1' | 'q2' | 'q3';

export interface PDAStateSpec {
  id: PDAStateId;
  label: string;
  role: string;
  isStart: boolean;
  isAccepting: boolean;
  description: string;
}

export interface PDATransitionRule {
  id: string;
  from: PDAStateId;
  to: PDAStateId;
  read: PDAToken | 'ε';
  pop: 'Z' | 'X';
  push: string; // 'XZ' | 'XX' | 'X' | 'ε' | 'Z'
  label: string;
  stackAction: string;
  oceanographicMeaning: string;
}

export interface PDAStepTrace {
  stepIndex: number;
  ruleId: string;
  fromState: PDAStateId;
  toState: PDAStateId;
  readSymbol: PDAToken | 'ε';
  readAlias: PDAAlias | 'ε';
  popSymbol: 'Z' | 'X';
  pushString: string;
  stackBefore: string[]; // top-to-bottom, e.g. ['X', 'X', 'Z']
  stackAfter: string[];
  remainingInput: string;
  note: string;
}

export interface PDASimulationResult {
  accepted: boolean;
  inputString: string;
  tokens: PDAToken[];
  finalState: PDAStateId;
  haltReason: string;
  steps: PDAStepTrace[];
  finalStack: string[];
  maxStackHeight: number;
  maxSurgeDepth: number;
  riseCount: number;
  holdCount: number;
  fallCount: number;
}

export interface PDATestCase {
  id: string;
  input: string;
  displayLabel: string;
  category: string;
  expected: 'ACCEPT' | 'REJECT';
  rationale: string;
}

export interface PDATestCaseResult extends PDATestCase {
  actual: 'ACCEPT' | 'REJECT';
  finalState: PDAStateId;
  stepsCount: number;
  maxSurgeDepth: number;
  finalStack: string[];
  passed: boolean;
  haltReason: string;
}

export const PDA_TOKEN_ALIAS: Record<PDAToken, PDAAlias> = {
  r: 'Rise',
  h: 'Hold',
  f: 'Fall',
};

export const PDA_STATES: PDAStateSpec[] = [
  {
    id: 'q0',
    label: 'BASELINE',
    role: 'Start State',
    isStart: true,
    isAccepting: false,
    description: 'Astronomical baseline with bottom-of-stack sentinel Z.',
  },
  {
    id: 'q1',
    label: 'SURGE_CLIMB',
    role: 'Push / Hold',
    isStart: false,
    isAccepting: false,
    description: 'Pushes X per Rise (r) unit; preserves stack across Hold (h) plateau.',
  },
  {
    id: 'q2',
    label: 'EBB_DRAIN',
    role: 'Pop / Drain',
    isStart: false,
    isAccepting: false,
    description: 'Pops one X per Fall (f) unit until surge volume returns to Z.',
  },
  {
    id: 'q3',
    label: 'EQUILIBRIUM',
    role: 'Accepting (F)',
    isStart: false,
    isAccepting: true,
    description: 'Balanced surge-ebb mass recovery verified on stack bottom Z.',
  },
];

export const PDA_TRANSITIONS: PDATransitionRule[] = [
  {
    id: 'T1',
    from: 'q0',
    to: 'q1',
    read: 'r',
    pop: 'Z',
    push: 'XZ',
    label: 'r, Z / XZ',
    stackAction: 'Push X onto Z',
    oceanographicMeaning: 'First Rise (r): initiate surge accumulation (n ≥ 1)',
  },
  {
    id: 'T2',
    from: 'q1',
    to: 'q1',
    read: 'r',
    pop: 'X',
    push: 'XX',
    label: 'r, X / XX',
    stackAction: 'Push X',
    oceanographicMeaning: 'Continued Rise (r): increment surge depth on stack',
  },
  {
    id: 'T3',
    from: 'q1',
    to: 'q1',
    read: 'h',
    pop: 'X',
    push: 'X',
    label: 'h, X / X',
    stackAction: 'No-op (keep X)',
    oceanographicMeaning: 'Plateau Hold (h): maintain peak elevation without changing volume',
  },
  {
    id: 'T4',
    from: 'q1',
    to: 'q2',
    read: 'f',
    pop: 'X',
    push: 'ε',
    label: 'f, X / ε',
    stackAction: 'Pop X',
    oceanographicMeaning: 'First Fall (f): begin ebb drainage against stored surge',
  },
  {
    id: 'T5',
    from: 'q2',
    to: 'q2',
    read: 'f',
    pop: 'X',
    push: 'ε',
    label: 'f, X / ε',
    stackAction: 'Pop X',
    oceanographicMeaning: 'Continued Fall (f): drain one surge unit per step',
  },
  {
    id: 'T6',
    from: 'q2',
    to: 'q3',
    read: 'ε',
    pop: 'Z',
    push: 'Z',
    label: 'ε, Z / Z',
    stackAction: 'Confirm Z',
    oceanographicMeaning: 'Stack bottom Z exposed: full surge-ebb balance verified',
  },
];

export const PDA_FORMAL_SPEC = {
  name: 'Symmetric Storm Surge & Ebb-Drainage Verifier',
  chomskyType: 'Type-2 Deterministic Pushdown Automaton (DPDA)',
  languageLatex: 'L(M_PDA) = { r^n h* f^n | n ≥ 1 }',
  tupleSummary: 'M_PDA = ({q0, q1, q2, q3}, {r, h, f}, {Z, X}, δ, q0, Z, {q3})',
  statesCount: 4,
  transitionsCount: 6,
  alphabet: ['r', 'h', 'f'] as PDAToken[],
  stackAlphabet: ['Z', 'X'],
  startState: 'q0' as PDAStateId,
  startStackSymbol: 'Z',
  acceptingStates: ['q3'] as PDAStateId[],
};

export const PDA_OFFICIAL_TEST_CASES: PDATestCase[] = [
  {
    id: 'P01',
    input: 'rf',
    displayLabel: 'Rise → Fall',
    category: 'Accept (Minimal n=1)',
    expected: 'ACCEPT',
    rationale: 'Single surge unit balanced by single ebb unit (n=1, 0 holds).',
  },
  {
    id: 'P02',
    input: 'rhf',
    displayLabel: 'Rise → Hold → Fall',
    category: 'Accept (Plateau n=1)',
    expected: 'ACCEPT',
    rationale: 'Single surge with 1 plateau hold and matching ebb.',
  },
  {
    id: 'P03',
    input: 'rrhhff',
    displayLabel: 'Rise² → Hold² → Fall²',
    category: 'Accept (Balanced n=2)',
    expected: 'ACCEPT',
    rationale: 'Two surge increments sustained over 2 holds and drained cleanly.',
  },
  {
    id: 'P04',
    input: 'rrrfff',
    displayLabel: 'Rise³ → Fall³',
    category: 'Accept (Steep n=3)',
    expected: 'ACCEPT',
    rationale: 'Three rapid rises immediately followed by three matching falls.',
  },
  {
    id: 'P05',
    input: 'rrrhfff',
    displayLabel: 'Rise³ → Hold → Fall³',
    category: 'Accept (Surge Pulse n=3)',
    expected: 'ACCEPT',
    rationale: 'Peak stack depth 3X with plateau hold fully drained to Z.',
  },
  {
    id: 'P06',
    input: 'rrrrhhhhffff',
    displayLabel: 'Rise⁴ → Hold⁴ → Fall⁴',
    category: 'Accept (Major Storm n=4)',
    expected: 'ACCEPT',
    rationale: 'Major 4-unit coastal storm surge and symmetric recovery.',
  },
  {
    id: 'P07',
    input: 'rrrhhhf',
    displayLabel: 'Rise³ → Hold³ → Fall',
    category: 'Reject (Under-Drained)',
    expected: 'REJECT',
    rationale: '2X surge units remain trapped on stack (flooding risk).',
  },
  {
    id: 'P08',
    input: 'rff',
    displayLabel: 'Rise → Fall²',
    category: 'Reject (Over-Drainage)',
    expected: 'REJECT',
    rationale: 'Excess Fall after Z equilibrium indicates negative blowout.',
  },
  {
    id: 'P09',
    input: 'rrf',
    displayLabel: 'Rise² → Fall',
    category: 'Reject (Unbalanced Surge)',
    expected: 'REJECT',
    rationale: '1X remains on stack in q2; insufficient ebb drainage.',
  },
  {
    id: 'P10',
    input: 'rfrf',
    displayLabel: 'Rise → Fall → Rise → Fall',
    category: 'Reject (Multi-Cycle Re-Surge)',
    expected: 'REJECT',
    rationale: 'Second Rise after equilibrium q3 violates single-pulse grammar.',
  },
  {
    id: 'P11',
    input: 'hff',
    displayLabel: 'Hold → Fall²',
    category: 'Reject (No Prior Surge)',
    expected: 'REJECT',
    rationale: 'Hold cannot start from baseline q0 with empty surge stack.',
  },
  {
    id: 'P12',
    input: '',
    displayLabel: 'ε (Empty Input)',
    category: 'Reject (Empty Pulse)',
    expected: 'REJECT',
    rationale: 'Enforces n ≥ 1; trivial empty sequence stays in non-accepting q0.',
  },
];

export function parsePDAInput(raw: string | Array<PDAToken | PDAAlias>): {
  tokens: PDAToken[];
  inputString: string;
  invalidSymbols: string[];
} {
  if (Array.isArray(raw)) {
    const tokens: PDAToken[] = [];
    const invalidSymbols: string[] = [];
    for (const item of raw) {
      const norm = String(item).trim().toLowerCase();
      if (norm === 'r' || norm === 'rise') tokens.push('r');
      else if (norm === 'h' || norm === 'hold') tokens.push('h');
      else if (norm === 'f' || norm === 'fall') tokens.push('f');
      else if (norm.length > 0) invalidSymbols.push(String(item));
    }
    return { tokens, inputString: tokens.join(''), invalidSymbols };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { tokens: [], inputString: '', invalidSymbols: [] };
  }

  // Support either compact string ("rrhhff") or word list ("Rise Hold Fall")
  const hasWordDelimiters = /[\s,→>-]+/.test(trimmed) || /(rise|hold|fall)/i.test(trimmed);
  if (hasWordDelimiters) {
    const parts = trimmed.split(/[\s,→>-]+/).filter(Boolean);
    return parsePDAInput(parts as Array<PDAToken | PDAAlias>);
  }

  const tokens: PDAToken[] = [];
  const invalidSymbols: string[] = [];
  for (const ch of trimmed.toLowerCase()) {
    if (ch === 'r' || ch === 'h' || ch === 'f') {
      tokens.push(ch);
    } else {
      invalidSymbols.push(ch);
    }
  }
  return { tokens, inputString: tokens.join(''), invalidSymbols };
}

export function simulatePDA(rawInput: string | Array<PDAToken | PDAAlias>): PDASimulationResult {
  const { tokens, inputString, invalidSymbols } = parsePDAInput(rawInput);

  if (invalidSymbols.length > 0) {
    return {
      accepted: false,
      inputString,
      tokens,
      finalState: 'q0',
      haltReason: `Rejected: Invalid symbol(s) "${invalidSymbols.join(', ')}" outside alphabet Σ = {r, h, f}.`,
      steps: [],
      finalStack: ['Z'],
      maxStackHeight: 1,
      maxSurgeDepth: 0,
      riseCount: 0,
      holdCount: 0,
      fallCount: 0,
    };
  }

  let state: PDAStateId = 'q0';
  let stack: string[] = ['Z']; // index 0 is top of stack
  const steps: PDAStepTrace[] = [];
  let maxStackHeight = 1;
  let maxSurgeDepth = 0;

  let riseCount = 0;
  let holdCount = 0;
  let fallCount = 0;
  for (const t of tokens) {
    if (t === 'r') riseCount++;
    else if (t === 'h') holdCount++;
    else if (t === 'f') fallCount++;
  }

  let idx = 0;
  let haltedEarlyReason: string | null = null;

  while (idx < tokens.length) {
    const sym = tokens[idx];
    const top = stack[0];
    const stackBefore = [...stack];

    // Check deterministic transition matching (state, sym, top)
    const rule = PDA_TRANSITIONS.find(
      (r) => r.from === state && r.read === sym && r.pop === top
    );

    if (!rule) {
      if (state === 'q0') {
        haltedEarlyReason = `Rejected at q0 (BASELINE): Expected Rise (r) to initiate surge, received '${PDA_TOKEN_ALIAS[sym]} (${sym})'.`;
      } else if (state === 'q1') {
        haltedEarlyReason = `Rejected at q1 (SURGE_CLIMB): Unexpected '${sym}' with stack top '${top}'.`;
      } else if (state === 'q2') {
        haltedEarlyReason = `Rejected at q2 (EBB_DRAIN): Expected Fall (f) to drain remaining surge, received '${PDA_TOKEN_ALIAS[sym]} (${sym})' before stack reached Z.`;
      } else {
        haltedEarlyReason = `Rejected at q3 (EQUILIBRIUM): Trailing '${PDA_TOKEN_ALIAS[sym]} (${sym})' arrived after surge-ebb equilibrium was already reached.`;
      }
      break;
    }

    // Apply pop & push
    const nextStack = stack.slice(1);
    if (rule.push !== 'ε') {
      const pushed = rule.push.split('');
      nextStack.unshift(...pushed);
    }

    stack = nextStack;
    state = rule.to;
    idx += 1;

    maxStackHeight = Math.max(maxStackHeight, stack.length);
    const xCount = stack.filter((s) => s === 'X').length;
    maxSurgeDepth = Math.max(maxSurgeDepth, xCount);

    steps.push({
      stepIndex: steps.length + 1,
      ruleId: rule.id,
      fromState: rule.from,
      toState: rule.to,
      readSymbol: sym,
      readAlias: PDA_TOKEN_ALIAS[sym],
      popSymbol: rule.pop,
      pushString: rule.push,
      stackBefore,
      stackAfter: [...stack],
      remainingInput: tokens.slice(idx).join('') || 'ε',
      note: rule.oceanographicMeaning,
    });

    // Immediate ε-closure transition from q2 when bottom sentinel Z is exposed
    if (state === 'q2' && stack[0] === 'Z') {
      const epsRule = PDA_TRANSITIONS.find(
        (r) => r.from === 'q2' && r.read === 'ε' && r.pop === 'Z'
      )!;
      const epsBefore = [...stack];
      // Pop Z, push Z -> stack unchanged
      state = epsRule.to;
      steps.push({
        stepIndex: steps.length + 1,
        ruleId: epsRule.id,
        fromState: epsRule.from,
        toState: epsRule.to,
        readSymbol: 'ε',
        readAlias: 'ε',
        popSymbol: 'Z',
        pushString: 'Z',
        stackBefore: epsBefore,
        stackAfter: [...stack],
        remainingInput: tokens.slice(idx).join('') || 'ε',
        note: epsRule.oceanographicMeaning,
      });
    }
  }

  const accepted = haltedEarlyReason === null && state === 'q3' && stack.length === 1 && stack[0] === 'Z';

  let haltReason = haltedEarlyReason ?? '';
  if (!haltedEarlyReason) {
    if (accepted) {
      haltReason = `Accepted at q3 (EQUILIBRIUM): Surge and ebb perfectly balanced (n = ${riseCount}, holds = ${holdCount}, max stack = ${maxSurgeDepth}X).`;
    } else if (tokens.length === 0) {
      haltReason = 'Rejected at q0 (BASELINE): Empty input ε rejected; at least one Rise–Fall pair (n ≥ 1) is required.';
    } else if (state === 'q1') {
      const remainingX = stack.filter((s) => s === 'X').length;
      haltReason = `Rejected at q1 (SURGE_CLIMB): Input ended before ebb drainage; ${remainingX} surge unit(s) (X) remain on stack.`;
    } else if (state === 'q2') {
      const remainingX = stack.filter((s) => s === 'X').length;
      haltReason = `Rejected at q2 (EBB_DRAIN): Incomplete drainage; ${remainingX} surge unit(s) (X) remain un-popped on stack.`;
    } else {
      haltReason = `Rejected at ${state}: Stack did not return to balanced equilibrium Z.`;
    }
  }

  return {
    accepted,
    inputString,
    tokens,
    finalState: state,
    haltReason,
    steps,
    finalStack: stack,
    maxStackHeight,
    maxSurgeDepth,
    riseCount,
    holdCount,
    fallCount,
  };
}

export function runPDABatchSuite(): {
  total: number;
  passed: number;
  results: PDATestCaseResult[];
} {
  const results: PDATestCaseResult[] = PDA_OFFICIAL_TEST_CASES.map((tc) => {
    const sim = simulatePDA(tc.input);
    const actual: 'ACCEPT' | 'REJECT' = sim.accepted ? 'ACCEPT' : 'REJECT';
    return {
      ...tc,
      actual,
      finalState: sim.finalState,
      stepsCount: sim.steps.length,
      maxSurgeDepth: sim.maxSurgeDepth,
      finalStack: sim.finalStack,
      passed: actual === tc.expected,
      haltReason: sim.haltReason,
    };
  });

  const passed = results.filter((r) => r.passed).length;
  return { total: results.length, passed, results };
}
