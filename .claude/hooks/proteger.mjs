// PreToolUse: impede editar arquivos gerados ou com segredos.
import { readFileSync } from 'node:fs';

const path = (JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path ?? '').replaceAll('\\', '/');
if (/(^|\/)(\.env(\.[^/]*)?|package-lock\.json)$|\/(dist|node_modules|\.git)\//.test(path) && !path.endsWith('.env.example')) {
  console.error(`Bloqueado: ${path} é gerado ou guarda segredo.`);
  process.exit(2);
}
