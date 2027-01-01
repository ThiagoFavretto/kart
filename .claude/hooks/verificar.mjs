// Stop: só deixa encerrar se os tipos e os testes de regras passarem quando há código alterado.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const changed = execFileSync('git', ['status', '--porcelain', '--', 'src', 'server', 'tests/unit'], { cwd, encoding: 'utf8' });
if (!changed.trim()) process.exit(0);

for (const args of [['node_modules/typescript/bin/tsc', '--noEmit'], ['node_modules/vitest/vitest.mjs', 'run']]) {
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`Falhou: ${args[0]}\n${(r.stdout + r.stderr).slice(-4000)}`);
    process.exit(2);
  }
}
