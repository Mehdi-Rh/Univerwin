import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const eslint = new ESLint({ cwd: root });

// Lints a throw-away file at a real path, so path-scoped rules and type info apply.
async function ruleIdsFor(relativePath: string, code: string): Promise<(string | null)[]> {
  const file = join(root, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, code);
  try {
    const [result] = await eslint.lintFiles([file]);
    return result?.messages.map((message) => message.ruleId) ?? [];
  } finally {
    rmSync(file);
  }
}

describe('lint rules', () => {
  it('rejects an explicit any', async () => {
    const ruleIds = await ruleIdsFor(
      'apps/api/src/lint-probe.ts',
      'export const value: any = 1;\n',
    );
    expect(ruleIds).toContain('@typescript-eslint/no-explicit-any');
  });

  it('rejects fetch in a web screen', async () => {
    const ruleIds = await ruleIdsFor(
      'apps/web/src/routes/lint-probe.ts',
      "export const load = () => fetch('/v1/courses');\n",
    );
    expect(ruleIds).toContain('no-restricted-globals');
  });

  it('rejects a direct API client import in a web feature', async () => {
    const ruleIds = await ruleIdsFor(
      'apps/web/src/features/lint-probe.ts',
      "export { client } from '../api/client.gen';\n",
    );
    expect(ruleIds).toContain('no-restricted-imports');
  });

  it('allows fetch outside screens', async () => {
    const ruleIds = await ruleIdsFor(
      'apps/web/src/api/lint-probe.ts',
      "export const load = () => fetch('/v1/courses');\n",
    );
    expect(ruleIds).not.toContain('no-restricted-globals');
  });

  it('rejects Kysely in a controller', async () => {
    const ruleIds = await ruleIdsFor(
      'apps/api/src/lint-probe.controller.ts',
      "import { Kysely } from 'kysely';\nexport const db = Kysely;\n",
    );
    expect(ruleIds).toContain('no-restricted-imports');
  });
});
