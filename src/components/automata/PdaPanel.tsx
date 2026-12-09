import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Trash2,
  Download,
  CheckCircle2,
  XCircle,
  Table as TableIcon,
  Activity,
  Plus,
  Database,
} from 'lucide-react';
import {
  PDA_FORMAL_SPEC,
  PDA_STATES,
  PDA_TRANSITIONS,
  PDAToken,
  PDASimulationResult,
  runPDABatchSuite,
  simulatePDA,
} from '@/engine/automata/pda';
import {
  exportPDAToJFLAPXml,
  exportPDATestInputsText,
  triggerFileDownload,
} from '@/engine/automata/jflapExporter';

const PDA_PRESETS: Array<{ label: string; input: string }> = [
  { label: 'Balanced (rrhhff)', input: 'rrhhff' },
  { label: 'Minimal (rf)', input: 'rf' },
  { label: 'Plateau (rhf)', input: 'rhf' },
  { label: 'Under-Drained (rrrhhhf)', input: 'rrrhhhf' },
  { label: 'Over-Drain (rff)', input: 'rff' },
  { label: 'Re-Surge (rfrf)', input: 'rfrf' },
];

export const PdaPanel: React.FC = () => {
  const [inputText, setInputText] = useState<string>('rrhhff');
  const [visibleStepCount, setVisibleStepCount] = useState<number | null>(null);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [bottomTab, setBottomTab] = useState<'trace' | 'batch'>('trace');

  const fullResult: PDASimulationResult = useMemo(
    () => simulatePDA(inputText),
    [inputText]
  );

  const batchReport = useMemo(() => runPDABatchSuite(), []);

  // Effective step count for step-by-step inspection
  const activeStepCount =
    visibleStepCount === null
      ? fullResult.steps.length
      : Math.min(visibleStepCount, fullResult.steps.length);

  const shownSteps = fullResult.steps.slice(0, activeStepCount);
  const lastStep = shownSteps.length > 0 ? shownSteps[shownSteps.length - 1] : null;
  const isAtEnd = activeStepCount >= fullResult.steps.length;

  useEffect(() => {
    if (!isAutoPlaying) return;
    if (activeStepCount >= fullResult.steps.length) {
      setIsAutoPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleStepCount((prev) => {
        const cur = prev === null ? 0 : prev;
        return Math.min(cur + 1, fullResult.steps.length);
      });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [isAutoPlaying, activeStepCount, fullResult.steps.length]);

  const currentState = lastStep ? lastStep.toState : 'q0';
  const currentStack = lastStep ? lastStep.stackAfter : ['Z'];
  const currentXCount = currentStack.filter((s) => s === 'X').length;
  const activeRuleId = lastStep?.ruleId ?? null;

  const handleLoadInput = (val: string) => {
    setIsAutoPlaying(false);
    setInputText(val);
    setVisibleStepCount(null);
  };

  const handleAppendToken = (tok: PDAToken) => {
    setIsAutoPlaying(false);
    setInputText((prev) => prev.trim() + tok);
    setVisibleStepCount(null);
  };

  const handleRemoveLastToken = () => {
    setIsAutoPlaying(false);
    setInputText((prev) => {
      const clean = prev.trim();
      return clean.length > 0 ? clean.slice(0, -1) : '';
    });
    setVisibleStepCount(null);
  };

  const handleStep = () => {
    setIsAutoPlaying(false);
    if (visibleStepCount === null) {
      setVisibleStepCount(fullResult.steps.length > 0 ? 1 : 0);
    } else if (visibleStepCount < fullResult.steps.length) {
      setVisibleStepCount(visibleStepCount + 1);
    }
  };

  const handleToggleAutoPlay = () => {
    if (isAutoPlaying) {
      setIsAutoPlaying(false);
      return;
    }
    if (activeStepCount >= fullResult.steps.length) {
      setVisibleStepCount(0);
    }
    setIsAutoPlaying(true);
  };

  const handleRunFull = () => {
    setIsAutoPlaying(false);
    setVisibleStepCount(null);
  };

  const handleReset = () => {
    setIsAutoPlaying(false);
    setVisibleStepCount(0);
  };

  const handleClear = () => {
    setIsAutoPlaying(false);
    setInputText('');
    setVisibleStepCount(null);
  };

  const handleDownloadJff = () => {
    triggerFileDownload('seasify_surge_pda.jff', exportPDAToJFLAPXml(), 'application/xml');
  };

  const handleDownloadInputs = () => {
    triggerFileDownload('pda_test_inputs.txt', exportPDATestInputsText(), 'text/plain');
  };

  const handleExportCsv = () => {
    const header = 'ID,Input,Category,Expected,Actual,FinalState,Steps,MaxStackX,Result';
    const rows = batchReport.results.map(
      (r) =>
        `${r.id},"${r.input || 'ε'}","${r.category}",${r.expected},${r.actual},${r.finalState},${r.stepsCount},${r.maxSurgeDepth},${r.passed ? 'PASS' : 'FAIL'}`
    );
    triggerFileDownload('seasify_pda_verification.csv', [header, ...rows].join('\n'), 'text/csv');
  };

  const nodePositions: Record<string, { x: number; y: number }> = {
    q0: { x: 95, y: 145 },
    q1: { x: 265, y: 145 },
    q2: { x: 435, y: 145 },
    q3: { x: 600, y: 145 },
  };

  return (
    <div data-testid="pda-panel" className="space-y-5">
      {/* Top 3 Compact Metric Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Charcoal PDA Model Card (4 cols) */}
        <div className="lg:col-span-4 bg-[#242424] text-white rounded-[24px] p-5 border border-[#383838] shadow-panel flex flex-col justify-between min-h-[126px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-white leading-tight">
                Pushdown Automaton
              </h3>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                {PDA_FORMAL_SPEC.name}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadJff}
              data-testid="pda-download-jff"
              className="px-3 py-1 rounded-full bg-[#333333] hover:bg-[#444444] border border-[#444444] text-xs font-semibold text-[#A5F5A6] flex items-center gap-1.5 transition shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.jff</span>
            </button>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <div className="w-9 h-9 rounded-2xl bg-[#333333] text-[#A5F5A6] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white font-mono">
                {PDA_FORMAL_SPEC.statesCount} states • {PDA_FORMAL_SPEC.transitionsCount} rules • Γ = &#123;Z, X&#125;
              </div>
              <div className="text-[11px] text-[#9CA3AF] mt-0.5 font-mono">
                L = &#123; rⁿ h* fⁿ | n ≥ 1 &#125; (Type-2 DPDA)
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Live Stack Memory (4 cols) */}
        <div className="lg:col-span-4 bg-surface rounded-[24px] p-5 border border-border shadow-panel flex flex-col justify-between min-h-[126px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#242424] text-white flex items-center justify-center shrink-0">
                <Database className="w-4 h-4 text-[#A5F5A6]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-primary-text leading-tight">
                  Live Stack Memory
                </h3>
                <p className="text-[11px] text-secondary-text">
                  LIFO surge depth accumulator
                </p>
              </div>
            </div>

            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EBE0FE] text-[#784FD8]">
              Peak: {fullResult.maxSurgeDepth}X
            </span>
          </div>

          <div className="flex items-end justify-between pt-2 gap-3">
            <div>
              <div className="text-2xl font-black font-sans text-primary-text tracking-tight">
                {currentXCount} <span className="text-sm font-bold text-secondary-text">X</span>
              </div>
              <div className="text-[11px] text-secondary-text">
                Stack: {currentStack.join(' · ')}
              </div>
            </div>

            <div className="flex items-center gap-1 flex-wrap justify-end">
              {currentStack.slice(0, 6).map((sym, i) => (
                <span
                  key={`${sym}-${i}`}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold border ${
                    sym === 'Z'
                      ? 'bg-[#242424] text-white border-[#242424]'
                      : 'bg-[#EBE0FE] text-[#784FD8] border-[#C5A8F8]'
                  }`}
                >
                  {sym}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Card 3: Mass-Balance Verdict (4 cols) */}
        <div className="lg:col-span-4 bg-surface rounded-[24px] p-5 border border-border shadow-panel flex flex-col justify-between min-h-[126px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                  !isAtEnd
                    ? 'bg-[#EBE0FE] text-[#784FD8]'
                    : fullResult.accepted
                    ? 'bg-[#DCFADC] text-[#227C34]'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {!isAtEnd ? (
                  <Activity className="w-4 h-4" />
                ) : fullResult.accepted ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-bold text-primary-text leading-tight">
                  Mass-Balance Verdict
                </h3>
                <p className="text-[11px] text-secondary-text">
                  State {currentState} • Step {activeStepCount}/{fullResult.steps.length}
                </p>
              </div>
            </div>

            <span
              data-testid="pda-verdict-badge"
              className={`px-3 py-0.5 rounded-full text-xs font-bold ${
                !isAtEnd
                  ? 'bg-[#EBE0FE] text-[#784FD8]'
                  : fullResult.accepted
                  ? 'bg-[#DCFADC] text-[#156024]'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {!isAtEnd ? 'STEPPING' : fullResult.accepted ? 'ACCEPTED' : 'REJECTED'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 text-center">
            <div className="py-1 px-2 rounded-xl bg-[#DCFADC]/60 border border-[#A5F5A6]/60">
              <span className="text-[10px] font-semibold text-[#156024] mr-1">Rise:</span>
              <span className="text-sm font-black text-[#171A18]">{fullResult.riseCount}</span>
            </div>
            <div className="py-1 px-2 rounded-xl bg-[#EBE0FE]/60 border border-[#C5A8F8]/60">
              <span className="text-[10px] font-semibold text-[#784FD8] mr-1">Hold:</span>
              <span className="text-sm font-black text-[#171A18]">{fullResult.holdCount}</span>
            </div>
            <div className="py-1 px-2 rounded-xl bg-amber-50 border border-amber-200">
              <span className="text-[10px] font-semibold text-amber-800 mr-1">Fall:</span>
              <span className="text-sm font-black text-[#171A18]">{fullResult.fallCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Interactive Workbench: Live Diagram + Stack Tower (7 cols) & Simulator Controls Right Next to It (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Live DPDA State Diagram & Stack Tower (7 cols) */}
        <div className="lg:col-span-7 bg-surface rounded-[28px] border border-border shadow-panel p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#EBE0FE] text-[#784FD8] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-primary-text leading-tight">
                  DPDA State & Stack Diagram
                </h3>
                <p className="text-[11px] text-secondary-text">
                  Watch active state & LIFO stack update live as you step or play
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-secondary-text">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#A5F5A6] border border-[#359D45] inline-block" />
                Active
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full border-2 border-[#171A18] inline-block" />
                Accept (q₃)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center flex-1">
            {/* SVG State Machine (9 cols inside) */}
            <div className="md:col-span-9 flex items-center justify-center">
              <svg
                data-testid="pda-state-svg"
                viewBox="0 0 680 225"
                className="w-full h-auto max-h-[230px] overflow-visible"
              >
                <defs>
                  <marker
                    id="pda-arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 9 5 L 0 9 z" fill="#4B5563" />
                  </marker>
                  <marker
                    id="pda-arrow-active"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0.5 L 10 5 L 0 9.5 z" fill="#359D45" />
                  </marker>
                </defs>

                {/* Start arrow to q0 */}
                <line
                  x1="18"
                  y1="145"
                  x2="52"
                  y2="145"
                  stroke="#171A18"
                  strokeWidth="2.5"
                  markerEnd="url(#pda-arrow)"
                />
                <rect x="8" y="122" width="32" height="16" rx="8" fill="#242424" />
                <text x="24" y="133" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#FFFFFF">
                  START
                </text>

                {/* T1: q0 -> q1 (r, Z / XZ) */}
                <line
                  x1="131"
                  y1="145"
                  x2="222"
                  y2="145"
                  stroke={activeRuleId === 'T1' ? '#359D45' : '#4B5563'}
                  strokeWidth={activeRuleId === 'T1' ? 3 : 2}
                  markerEnd={activeRuleId === 'T1' ? 'url(#pda-arrow-active)' : 'url(#pda-arrow)'}
                />
                <rect
                  x="146"
                  y="117"
                  width="64"
                  height="19"
                  rx="9"
                  fill={activeRuleId === 'T1' ? '#DCFADC' : '#F7F9F6'}
                  stroke={activeRuleId === 'T1' ? '#359D45' : '#D9DEDA'}
                />
                <text
                  x="178"
                  y="130"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#171A18"
                >
                  r, Z / XZ
                </text>

                {/* T2: q1 self-loop (r, X / XX) */}
                <path
                  d="M 244 115 C 218 48, 268 48, 264 108"
                  fill="none"
                  stroke={activeRuleId === 'T2' ? '#359D45' : '#4B5563'}
                  strokeWidth={activeRuleId === 'T2' ? 3 : 2}
                  markerEnd={activeRuleId === 'T2' ? 'url(#pda-arrow-active)' : 'url(#pda-arrow)'}
                />
                <rect
                  x="194"
                  y="36"
                  width="66"
                  height="19"
                  rx="9"
                  fill={activeRuleId === 'T2' ? '#DCFADC' : '#F7F9F6'}
                  stroke={activeRuleId === 'T2' ? '#359D45' : '#D9DEDA'}
                />
                <text
                  x="227"
                  y="49"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#171A18"
                >
                  r, X / XX
                </text>

                {/* T3: q1 self-loop (h, X / X) */}
                <path
                  d="M 268 108 C 276 48, 326 48, 290 115"
                  fill="none"
                  stroke={activeRuleId === 'T3' ? '#359D45' : '#4B5563'}
                  strokeWidth={activeRuleId === 'T3' ? 3 : 2}
                  markerEnd={activeRuleId === 'T3' ? 'url(#pda-arrow-active)' : 'url(#pda-arrow)'}
                />
                <rect
                  x="278"
                  y="36"
                  width="60"
                  height="19"
                  rx="9"
                  fill={activeRuleId === 'T3' ? '#DCFADC' : '#EBE0FE'}
                  stroke={activeRuleId === 'T3' ? '#359D45' : '#C5A8F8'}
                />
                <text
                  x="308"
                  y="49"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#171A18"
                >
                  h, X / X
                </text>

                {/* T4: q1 -> q2 (f, X / ε) */}
                <line
                  x1="301"
                  y1="145"
                  x2="392"
                  y2="145"
                  stroke={activeRuleId === 'T4' ? '#359D45' : '#4B5563'}
                  strokeWidth={activeRuleId === 'T4' ? 3 : 2}
                  markerEnd={activeRuleId === 'T4' ? 'url(#pda-arrow-active)' : 'url(#pda-arrow)'}
                />
                <rect
                  x="319"
                  y="117"
                  width="58"
                  height="19"
                  rx="9"
                  fill={activeRuleId === 'T4' ? '#DCFADC' : '#F7F9F6'}
                  stroke={activeRuleId === 'T4' ? '#359D45' : '#D9DEDA'}
                />
                <text
                  x="348"
                  y="130"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#171A18"
                >
                  f, X / ε
                </text>

                {/* T5: q2 self-loop (f, X / ε) */}
                <path
                  d="M 418 112 C 405 55, 465 55, 452 112"
                  fill="none"
                  stroke={activeRuleId === 'T5' ? '#359D45' : '#4B5563'}
                  strokeWidth={activeRuleId === 'T5' ? 3 : 2}
                  markerEnd={activeRuleId === 'T5' ? 'url(#pda-arrow-active)' : 'url(#pda-arrow)'}
                />
                <rect
                  x="406"
                  y="36"
                  width="58"
                  height="19"
                  rx="9"
                  fill={activeRuleId === 'T5' ? '#DCFADC' : '#F7F9F6'}
                  stroke={activeRuleId === 'T5' ? '#359D45' : '#D9DEDA'}
                />
                <text
                  x="435"
                  y="49"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#171A18"
                >
                  f, X / ε
                </text>

                {/* T6: q2 -> q3 (ε, Z / Z) */}
                <line
                  x1="471"
                  y1="145"
                  x2="557"
                  y2="145"
                  stroke={activeRuleId === 'T6' ? '#359D45' : '#4B5563'}
                  strokeWidth={activeRuleId === 'T6' ? 3 : 2}
                  markerEnd={activeRuleId === 'T6' ? 'url(#pda-arrow-active)' : 'url(#pda-arrow)'}
                />
                <rect
                  x="486"
                  y="117"
                  width="58"
                  height="19"
                  rx="9"
                  fill={activeRuleId === 'T6' ? '#DCFADC' : '#F7F9F6'}
                  stroke={activeRuleId === 'T6' ? '#359D45' : '#D9DEDA'}
                />
                <text
                  x="515"
                  y="130"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="bold"
                  fontFamily="monospace"
                  fill="#171A18"
                >
                  ε, Z / Z
                </text>

                {/* State Nodes */}
                {PDA_STATES.map((st) => {
                  const pos = nodePositions[st.id];
                  const isActive = currentState === st.id;
                  return (
                    <g key={st.id} transform={`translate(${pos.x}, ${pos.y})`}>
                      {isActive && (
                        <circle
                          r={40}
                          fill="none"
                          stroke="#68DD79"
                          strokeWidth="3"
                          className="animate-pulse"
                        />
                      )}
                      <circle
                        r={34}
                        fill={isActive ? '#DCFADC' : st.isAccepting ? '#F7F9F6' : '#FFFFFF'}
                        stroke={isActive ? '#359D45' : '#242424'}
                        strokeWidth={isActive ? 2.5 : 2}
                      />
                      {st.isAccepting && (
                        <circle
                          r={28}
                          fill="none"
                          stroke={isActive ? '#359D45' : '#242424'}
                          strokeWidth="1.6"
                        />
                      )}
                      <text
                        y="-2"
                        textAnchor="middle"
                        fontSize="14"
                        fontWeight="bold"
                        fontFamily="monospace"
                        fill="#171A18"
                      >
                        {st.id}
                      </text>
                      <text
                        y="12"
                        textAnchor="middle"
                        fontSize="7.2"
                        fontWeight="bold"
                        fill={isActive ? '#156024' : '#737A75'}
                      >
                        {st.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Visual LIFO Stack Tower (3 cols inside) */}
            <div className="md:col-span-3 bg-surface-card rounded-2xl border border-border p-3 flex flex-col justify-between min-h-[205px]">
              <div className="flex items-center justify-between text-[11px] font-bold text-primary-text mb-1.5">
                <span>LIFO Stack</span>
                <span className="font-mono text-[#784FD8]">TOP ↓</span>
              </div>

              <div
                data-testid="pda-stack-tower"
                className="flex-1 flex flex-col justify-end gap-1 py-1"
              >
                {currentStack.map((sym, idx) => (
                  <div
                    key={`${sym}-${idx}`}
                    className={`w-full py-1 px-2 rounded-xl text-center font-mono text-[11px] font-bold border transition-all ${
                      sym === 'Z'
                        ? 'bg-[#242424] text-white border-[#242424]'
                        : idx === 0
                        ? 'bg-[#A5F5A6] text-[#171A18] border-[#68DD79] shadow-xs'
                        : 'bg-[#EBE0FE] text-[#784FD8] border-[#C5A8F8]'
                    }`}
                  >
                    {sym === 'Z' ? 'Z (Bottom)' : `X (Surge #${currentStack.length - 1 - idx})`}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px] text-secondary-text">
            <div>
              <span className="font-bold text-primary-text">7-Tuple: </span>
              <span className="font-mono">{PDA_FORMAL_SPEC.tupleSummary}</span>
            </div>
            <span>Non-regular via Pumping Lemma</span>
          </div>
        </div>

        {/* Right: PDA Sequence Simulator Controls Right Beside Diagram (5 cols) */}
        <div className="lg:col-span-5 bg-surface rounded-[28px] border border-border shadow-panel p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleAutoPlay}
                  disabled={fullResult.steps.length === 0}
                  data-testid="pda-icon-play-btn"
                  title={isAutoPlaying ? 'Pause simulation' : 'Animate simulation'}
                  aria-label={isAutoPlaying ? 'Pause simulation' : 'Animate simulation'}
                  className="w-9 h-9 rounded-2xl bg-[#DCFADC] hover:bg-[#A5F5A6] text-[#227C34] flex items-center justify-center shrink-0 transition active:scale-95 cursor-pointer disabled:opacity-40"
                >
                  {isAutoPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                </button>
                <div>
                  <h3 className="text-base font-bold text-primary-text leading-tight">
                    PDA Sequence Simulator
                  </h3>
                  <p className="text-[11px] text-secondary-text">
                    Pick a preset or type r / h / f and step live
                  </p>
                </div>
              </div>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-1.5">
              {PDA_PRESETS.map((p) => (
                <button
                  key={p.input}
                  type="button"
                  onClick={() => handleLoadInput(p.input)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                    inputText === p.input
                      ? 'bg-[#171A18] text-white border-[#171A18]'
                      : 'bg-white text-primary-text border-border hover:bg-surface-muted'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Direct Input & Token Buttons */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="pda-input"
                  value={inputText}
                  onChange={(e) => handleLoadInput(e.target.value)}
                  placeholder="Enter r, h, f string (e.g. rrhhff)"
                  className="flex-1 px-3 py-1.5 rounded-2xl border border-border bg-white font-mono text-xs font-bold text-primary-text focus:outline-none focus:ring-2 focus:ring-[#68DD79]"
                />
                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear input"
                  className="p-1.5 rounded-xl border border-border bg-white hover:bg-red-50 text-secondary-text hover:text-red-600 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAppendToken('r')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DCFADC] text-[#156024] border border-[#A5F5A6] text-[11px] font-mono font-bold hover:brightness-95 transition"
                >
                  <Plus className="w-3 h-3" /> Rise (r)
                </button>
                <button
                  type="button"
                  onClick={() => handleAppendToken('h')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EBE0FE] text-[#784FD8] border border-[#C5A8F8] text-[11px] font-mono font-bold hover:brightness-95 transition"
                >
                  <Plus className="w-3 h-3" /> Hold (h)
                </button>
                <button
                  type="button"
                  onClick={() => handleAppendToken('f')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[11px] font-mono font-bold hover:brightness-95 transition"
                >
                  <Plus className="w-3 h-3" /> Fall (f)
                </button>
                {inputText.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRemoveLastToken}
                    className="px-2 py-1 rounded-full border border-border bg-white text-[11px] font-semibold text-secondary-text hover:text-primary-text"
                  >
                    ⌫
                  </button>
                )}
              </div>
            </div>

            {/* Playback Controls with Auto-Play */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <button
                type="button"
                onClick={handleToggleAutoPlay}
                disabled={fullResult.steps.length === 0}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#359D45] text-white hover:bg-[#2e873b] text-xs font-semibold transition disabled:opacity-40"
              >
                {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isAutoPlaying ? 'Pause' : 'Animate'}</span>
              </button>
              <button
                type="button"
                onClick={handleStep}
                disabled={activeStepCount >= fullResult.steps.length}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#242424] text-white hover:bg-black text-xs font-semibold transition disabled:opacity-40"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Step ({activeStepCount}/{fullResult.steps.length})</span>
              </button>
              <button
                type="button"
                onClick={handleRunFull}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-muted hover:bg-border text-primary-text text-xs font-semibold transition"
              >
                <span>Run Full</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface-muted hover:bg-border text-primary-text text-xs font-medium transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Verdict Callout */}
          <div
            data-testid="pda-result-banner"
            className={`p-3.5 rounded-[20px] border ${
              !isAtEnd
                ? 'bg-[#EBE0FE]/60 border-[#C5A8F8] text-[#171A18]'
                : fullResult.accepted
                ? 'bg-[#DCFADC] border-[#A5F5A6] text-[#156024]'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-xs sm:text-sm">
                {!isAtEnd
                  ? `Stepping "${fullResult.inputString || 'ε'}" (${activeStepCount}/${fullResult.steps.length})`
                  : fullResult.accepted
                  ? 'Surge–Ebb Symmetry Accepted'
                  : 'Surge–Ebb Symmetry Rejected'}
              </span>
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-[#171A18]">
                {currentState}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed">
              {!isAtEnd
                ? lastStep
                  ? `Rule ${lastStep.ruleId}: ${lastStep.note}`
                  : 'Ready at q0 with stack [Z]. Click Animate or Step.'
                : fullResult.haltReason}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Reference Row: Formal PDA Transition Rules (4 cols) + Trace & 12-Case Batch Suite (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Formal PDA Transition Table (4 cols) */}
        <div className="lg:col-span-4 bg-surface rounded-[28px] border border-border shadow-panel p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-2xl bg-[#DCFADC] text-[#227C34] flex items-center justify-center shrink-0">
                <TableIcon className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-primary-text leading-tight">
                  PDA Transition Rules
                </h3>
                <p className="text-[11px] text-secondary-text">
                  δ(q, read, pop) → (q′, push)
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-secondary-text">
                    <th className="pb-2 font-semibold">Rule</th>
                    <th className="pb-2 font-semibold">Transition</th>
                    <th className="pb-2 font-semibold">Stack Op</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {PDA_TRANSITIONS.map((r) => {
                    const isActive = activeRuleId === r.id;
                    return (
                      <tr
                        key={r.id}
                        className={isActive ? 'bg-[#DCFADC]/70 font-semibold' : 'hover:bg-surface-muted/40'}
                      >
                        <td className="py-2 font-mono font-bold text-primary-text">
                          {r.from}→{r.to}
                        </td>
                        <td className="py-2 font-mono text-[#784FD8] font-bold">
                          {r.label}
                        </td>
                        <td className="py-2 text-secondary-text text-[11px]">
                          {r.stackAction}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-border/60">
            <div className="p-2 rounded-xl bg-surface-muted text-[11px] font-mono text-primary-text">
              Type-2 Context-Free: O(n) time, O(n) stack space
            </div>
          </div>
        </div>

        {/* Right: Step Trace & Official 12-Case Suite (8 cols) */}
        <div className="lg:col-span-8 bg-surface rounded-[28px] border border-border shadow-panel p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#DCFADC] text-[#227C34] flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-primary-text leading-tight">
                    {bottomTab === 'trace'
                      ? 'Instantaneous Descriptions & Stack Trace'
                      : 'Official 12-Case PDA Verification Suite'}
                  </h3>
                  <p className="text-[11px] text-secondary-text">
                    {bottomTab === 'trace'
                      ? 'Step-by-step configuration (q, remaining input, stack)'
                      : `${batchReport.passed}/${batchReport.total} PASS — Click any case to load into simulator`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 bg-surface-muted p-1 rounded-full border border-border">
                <button
                  type="button"
                  onClick={() => setBottomTab('trace')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    bottomTab === 'trace'
                      ? 'bg-[#171A18] text-white'
                      : 'text-secondary-text hover:text-primary-text'
                  }`}
                >
                  Stack Trace ({shownSteps.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('batch')}
                  data-testid="pda-batch-tab"
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    bottomTab === 'batch'
                      ? 'bg-[#171A18] text-white'
                      : 'text-secondary-text hover:text-primary-text'
                  }`}
                >
                  12-Case Suite ({batchReport.passed}/{batchReport.total})
                </button>
              </div>
            </div>

            {bottomTab === 'trace' ? (
              <div className="overflow-x-auto rounded-2xl border border-border bg-white max-h-[260px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-surface-muted/90 border-b border-border text-secondary-text text-[10px] uppercase">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Transition</th>
                      <th className="py-2 px-3">Read</th>
                      <th className="py-2 px-3">Stack Op</th>
                      <th className="py-2 px-3">Stack After</th>
                      <th className="py-2 px-3">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {shownSteps.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-secondary-text italic">
                          Initial configuration: (q₀, {fullResult.inputString || 'ε'}, Z). Click Animate or Step.
                        </td>
                      </tr>
                    ) : (
                      shownSteps.map((s) => (
                        <tr key={s.stepIndex} className="hover:bg-surface-muted/30">
                          <td className="py-2 px-3 font-mono font-bold">{s.stepIndex}</td>
                          <td className="py-2 px-3 font-mono font-bold text-primary-text">
                            {s.fromState} → {s.toState}
                          </td>
                          <td className="py-2 px-3 font-mono">
                            <span className="px-2 py-0.5 rounded-full bg-surface-muted border border-border font-bold">
                              {s.readSymbol} ({s.readAlias})
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[#784FD8] font-semibold">
                            {s.popSymbol} / {s.pushString}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-[#156024]">
                            [{s.stackAfter.join('')}]
                          </td>
                          <td className="py-2 px-3 font-mono text-secondary-text">
                            {s.remainingInput}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#DCFADC] text-[#156024]">
                    {batchReport.passed}/{batchReport.total} PASS
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadInputs}
                      className="px-3 py-1 rounded-full border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-primary-text"
                    >
                      Export Inputs (.txt)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="px-3 py-1 rounded-full border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-primary-text"
                    >
                      Export CSV
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-border bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-surface-muted/90 border-b border-border text-secondary-text text-[10px] uppercase">
                      <tr>
                        <th className="py-2 px-3">ID</th>
                        <th className="py-2 px-3">Input</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Verdict</th>
                        <th className="py-2 px-3">Final</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {batchReport.results.map((r) => (
                        <tr
                          key={r.id}
                          onClick={() => handleLoadInput(r.input)}
                          className="cursor-pointer hover:bg-[#DCFADC]/30 transition"
                        >
                          <td className="py-1.5 px-3 font-mono font-bold">{r.id}</td>
                          <td className="py-1.5 px-3 font-mono font-bold text-primary-text">
                            {r.input || 'ε'}
                          </td>
                          <td className="py-1.5 px-3 text-secondary-text">{r.category}</td>
                          <td className="py-1.5 px-3 font-mono font-bold">
                            <span
                              className={
                                r.actual === 'ACCEPT' ? 'text-[#227C34]' : 'text-amber-700'
                              }
                            >
                              {r.actual}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 font-mono">{r.finalState}</td>
                          <td className="py-1.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-[#DCFADC] text-[#156024] font-bold text-[10px]">
                              {r.passed ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PdaPanel;
