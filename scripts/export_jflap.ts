import fs from 'node:fs';
import path from 'node:path';
import {
  exportDFAToJFLAPXml,
  exportPDAToJFLAPXml,
  exportPDATestInputsText,
} from '../src/engine/automata/jflapExporter';
import { PREDEFINED_PATTERNS } from '../src/engine/automata/predefinedRules';
import { runPDABatchSuite } from '../src/engine/automata/pda';

const outDir = path.resolve(process.cwd(), 'jflap');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(outDir, 'seasify_tide_dfa.jff'),
  exportDFAToJFLAPXml(PREDEFINED_PATTERNS[0]),
  'utf-8'
);
fs.writeFileSync(
  path.join(outDir, 'seasify_surge_pda.jff'),
  exportPDAToJFLAPXml(),
  'utf-8'
);
fs.writeFileSync(
  path.join(outDir, 'pda_test_inputs.txt'),
  exportPDATestInputsText(),
  'utf-8'
);

const dfaInputs = [
  'Rise Hold Fall',
  'Rise Hold Hold Fall',
  'Rise Hold Fall Stabilize',
  'Normal Rise Hold Fall',
  'Rise Rise Hold Fall',
  'Normal Normal Normal',
  'Rise Hold Hold',
  'Fall',
];
fs.writeFileSync(
  path.join(outDir, 'dfa_test_inputs.txt'),
  dfaInputs.join('\n') + '\n',
  'utf-8'
);

const pdaBatch = runPDABatchSuite();
console.log(`Exported JFLAP files to ${outDir}. PDA suite: ${pdaBatch.passed}/${pdaBatch.total} PASS`);
