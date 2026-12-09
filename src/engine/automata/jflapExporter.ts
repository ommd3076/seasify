import { FormalDFA } from '@/types/automata';
import { PREDEFINED_PATTERNS } from './predefinedRules';
import { PDA_OFFICIAL_TEST_CASES, PDA_STATES, PDA_TRANSITIONS } from './pda';

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const JFLAP_DFA_SYMBOL_MAP: Record<string, string> = {
  Rise: 'r',
  Hold: 'h',
  Fall: 'f',
  Stabilize: 's',
  Normal: 'n',
  Low: 'l',
  Gap: 'g',
  Extreme: 'e',
};

/**
 * Exports a FormalDFA (defaulting to Layer 1 Elevated Tide Event with Recovery)
 * into valid JFLAP 7.1 Finite Automaton (.jff) XML format using single-char symbols.
 */
export function exportDFAToJFLAPXml(dfa: FormalDFA = PREDEFINED_PATTERNS[0]): string {
  const stateIndexMap = new Map<string, number>();
  dfa.states.forEach((s, i) => stateIndexMap.set(s.id, i));

  const spacing = 190;
  const statesXml = dfa.states
    .map((s, idx) => {
      const id = stateIndexMap.get(s.id)!;
      const x = 130 + idx * spacing;
      const y = idx % 2 === 0 ? 170 : 120;
      const isInitial = s.isStart || s.id === dfa.startState;
      const isFinal = s.isAccepting || dfa.acceptingStates.includes(s.id);
      return [
        `\t\t<state id="${id}" name="${escapeXml(s.id)}">`,
        `\t\t\t<x>${x.toFixed(1)}</x>`,
        `\t\t\t<y>${y.toFixed(1)}</y>`,
        `\t\t\t<label>${escapeXml(s.label)}</label>`,
        isInitial ? `\t\t\t<initial/>` : null,
        isFinal ? `\t\t\t<final/>` : null,
        `\t\t</state>`,
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const transitionsXml = dfa.transitions
    .map((tr) => {
      const fromId = stateIndexMap.get(tr.from) ?? 0;
      const toId = stateIndexMap.get(tr.to) ?? 0;
      const sym = JFLAP_DFA_SYMBOL_MAP[tr.symbol] ?? tr.symbol;
      return [
        `\t\t<transition>`,
        `\t\t\t<from>${fromId}</from>`,
        `\t\t\t<to>${toId}</to>`,
        `\t\t\t<read>${escapeXml(sym)}</read>`,
        `\t\t</transition>`,
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?><!--Created with Seasify Automata Engine for JFLAP 7.1.--><structure>
\t<type>fa</type>
\t<automaton>
\t\t<!--The list of states.-->
${statesXml}
\t\t<!--The list of transitions.-->
${transitionsXml}
\t</automaton>
</structure>
`;
}

/**
 * Exports the Layer 2 Seasify 4-State, 6-Transition Deterministic Pushdown Automaton
 * into valid JFLAP 7.1 Pushdown Automaton (.jff) XML format.
 */
export function exportPDAToJFLAPXml(): string {
  const coords: Record<string, { x: number; y: number }> = {
    q0: { x: 120, y: 185 },
    q1: { x: 300, y: 185 },
    q2: { x: 490, y: 185 },
    q3: { x: 680, y: 185 },
  };

  const stateIndexMap: Record<string, number> = {
    q0: 0,
    q1: 1,
    q2: 2,
    q3: 3,
  };

  const statesXml = PDA_STATES.map((s) => {
    const id = stateIndexMap[s.id];
    const pos = coords[s.id];
    return [
      `\t\t<state id="${id}" name="${escapeXml(s.id)}">`,
      `\t\t\t<x>${pos.x.toFixed(1)}</x>`,
      `\t\t\t<y>${pos.y.toFixed(1)}</y>`,
      `\t\t\t<label>${escapeXml(s.label)}</label>`,
      s.isStart ? `\t\t\t<initial/>` : null,
      s.isAccepting ? `\t\t\t<final/>` : null,
      `\t\t</state>`,
    ]
      .filter(Boolean)
      .join('\n');
  }).join('\n');

  const transitionsXml = PDA_TRANSITIONS.map((tr) => {
    const fromId = stateIndexMap[tr.from];
    const toId = stateIndexMap[tr.to];
    const readXml = tr.read === 'ε' ? `\t\t\t<read/>` : `\t\t\t<read>${escapeXml(tr.read)}</read>`;
    const popXml = `\t\t\t<pop>${escapeXml(tr.pop)}</pop>`;
    const pushXml = tr.push === 'ε' ? `\t\t\t<push/>` : `\t\t\t<push>${escapeXml(tr.push)}</push>`;
    return [
      `\t\t<transition>`,
      `\t\t\t<from>${fromId}</from>`,
      `\t\t\t<to>${toId}</to>`,
      readXml,
      popXml,
      pushXml,
      `\t\t</transition>`,
    ].join('\n');
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?><!--Created with Seasify PDA Engine for JFLAP 7.1.--><structure>
\t<type>pda</type>
\t<automaton>
\t\t<!--The list of states.-->
${statesXml}
\t\t<!--The list of transitions.-->
${transitionsXml}
\t</automaton>
</structure>
`;
}

export function exportPDATestInputsText(): string {
  return PDA_OFFICIAL_TEST_CASES.map((tc) => tc.input).join('\n') + '\n';
}

export function triggerFileDownload(filename: string, content: string, mimeType = 'application/xml'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
