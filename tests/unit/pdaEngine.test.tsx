import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  simulatePDA,
  runPDABatchSuite,
  PDA_STATES,
  PDA_TRANSITIONS,
} from '@/engine/automata/pda';
import {
  exportDFAToJFLAPXml,
  exportPDAToJFLAPXml,
  exportPDATestInputsText,
} from '@/engine/automata/jflapExporter';
import AutomataLabScreen from '@/screens/AutomataLabScreen';

describe('Layer 2 Pushdown Automaton (DPDA) Engine', () => {
  it('defines the 4-state, 6-transition deterministic PDA specification', () => {
    expect(PDA_STATES).toHaveLength(4);
    expect(PDA_TRANSITIONS).toHaveLength(6);
    expect(PDA_STATES.filter((s) => s.isStart).map((s) => s.id)).toEqual(['q0']);
    expect(PDA_STATES.filter((s) => s.isAccepting).map((s) => s.id)).toEqual(['q3']);
  });

  it('accepts valid balanced surge-hold-ebb sequences r^n h* f^n (n >= 1)', () => {
    for (const valid of ['rf', 'rhf', 'rrhhff', 'rrrfff', 'rrrhfff', 'rrrrhhhhffff']) {
      const res = simulatePDA(valid);
      expect(res.accepted).toBe(true);
      expect(res.finalState).toBe('q3');
      expect(res.finalStack).toEqual(['Z']);
    }
  });

  it('accepts word-delimited aliases (Rise, Hold, Fall)', () => {
    const res = simulatePDA('Rise, Rise, Hold, Fall, Fall');
    expect(res.accepted).toBe(true);
    expect(res.inputString).toBe('rrhff');
    expect(res.maxSurgeDepth).toBe(2);
  });

  it('rejects unbalanced, over-drained, re-surge, and empty inputs', () => {
    for (const invalid of ['rrrhhhf', 'rff', 'rrf', 'rfrf', 'hff', '', 'r', 'f']) {
      const res = simulatePDA(invalid);
      expect(res.accepted).toBe(false);
    }
  });

  it('passes all 12 official verification test cases', () => {
    const batch = runPDABatchSuite();
    expect(batch.total).toBe(12);
    expect(batch.passed).toBe(12);
  });

  it('exports valid JFLAP 7.1 XML for both DFA and PDA', () => {
    const dfaXml = exportDFAToJFLAPXml();
    expect(dfaXml).toContain('<type>fa</type>');
    expect(dfaXml).toContain('<initial/>');
    expect(dfaXml).toContain('<final/>');

    const pdaXml = exportPDAToJFLAPXml();
    expect(pdaXml).toContain('<type>pda</type>');
    expect(pdaXml).toContain('<pop>Z</pop>');
    expect(pdaXml).toContain('<push>XZ</push>');
    expect(pdaXml).toContain('<initial/>');
    expect(pdaXml).toContain('<final/>');

    const inputsTxt = exportPDATestInputsText();
    expect(inputsTxt.split('\n').length).toBeGreaterThanOrEqual(12);
  });
});

describe('AutomataLabScreen PDA Integration', () => {
  it('defaults to Layer 1 DFA without breaking existing UI and switches cleanly to Layer 2 PDA', () => {
    render(
      <MemoryRouter>
        <AutomataLabScreen />
      </MemoryRouter>
    );

    // Default DFA content still present with interactive Run & Play controls
    expect(screen.getByText('Active Rule Set')).toBeInTheDocument();
    expect(screen.getByText('Sequence Simulator')).toBeInTheDocument();
    expect(screen.getByTestId('dfa-run-btn')).toBeInTheDocument();
    expect(screen.getByTestId('dfa-icon-play-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('dfa-run-btn'));
    expect(screen.getByTestId('dfa-result-banner')).toHaveTextContent('Pattern matched');

    // Switch to Layer 2 PDA
    fireEvent.click(screen.getByTestId('tab-pda-layer'));
    expect(screen.getByTestId('pda-panel')).toBeInTheDocument();
    expect(screen.getByTestId('pda-verdict-badge')).toHaveTextContent('ACCEPTED');

    // Type an invalid sequence in simulator
    const input = screen.getByTestId('pda-input');
    fireEvent.change(input, { target: { value: 'rff' } });
    expect(screen.getByTestId('pda-verdict-badge')).toHaveTextContent('REJECTED');

    // Open 12-case batch suite tab
    fireEvent.click(screen.getByTestId('pda-batch-tab'));
    expect(screen.getAllByText(/12\/12 PASS/).length).toBeGreaterThan(0);

    // Click the green Play icon button on PDA Sequence Simulator to animate from step 0
    const iconPlayBtn = screen.getByTestId('pda-icon-play-btn');
    expect(iconPlayBtn).toBeInTheDocument();
    fireEvent.click(iconPlayBtn);
    expect(screen.getByTestId('pda-verdict-badge')).toHaveTextContent('STEPPING');
  });
});
