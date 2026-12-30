import fs from 'node:fs';
import path from 'node:path';

// repo-wide guards: full run and `pnpm test:ratchets` only, not test:changed/test:related
export const RATCHET_TESTS = [
    'components/battle/__tests__/no-system-literals.test.ts',
    'components/content-import/__tests__/compendium-layering.test.ts',
    'components/ui/__tests__/eslint-guards.test.ts',
    'lib/__tests__/action-flag-readers.test.ts',
    'lib/__tests__/ai-route-guards.test.ts',
    'lib/__tests__/campaign-rules-writer.test.ts',
    'lib/__tests__/campaign-rows.test.ts',
    'lib/__tests__/classes-enabled-guard.test.ts',
    'lib/__tests__/clamp-inline-baseline.test.ts',
    'lib/__tests__/direct-guard-calls.test.ts',
    'lib/__tests__/leave-after-save-calls.test.ts',
    'lib/__tests__/client-entry-imports.test.ts',
    'lib/__tests__/cyrillic-comments.test.ts',
    'lib/__tests__/demo-branches.test.ts',
    'lib/__tests__/effect-removal.test.ts',
    'lib/__tests__/escape-listeners.test.ts',
    'lib/__tests__/grid-barrel-no-interaction.test.ts',
    'lib/__tests__/grid-calls.test.ts',
    'lib/__tests__/icon-buckets-immutable.test.ts',
    'lib/__tests__/import-cycles.test.ts',
    'lib/__tests__/item-readers-guard.test.ts',
    'lib/__tests__/layer-queries.test.ts',
    'lib/__tests__/lookup-lazy-toplevel.test.ts',
    'lib/__tests__/migrations-rls.test.ts',
    'lib/__tests__/file-size.test.ts',
    'lib/__tests__/function-length.test.ts',
    'lib/__tests__/no-content-names.test.ts',
    'lib/__tests__/page-no-prisma.test.ts',
    'lib/__tests__/props-budget.test.ts',
    'lib/__tests__/ratchet-growth.test.ts',
    'lib/__tests__/stored-forms-complete.test.ts',
    'lib/__tests__/raw-controls-baseline.test.ts',
    'lib/__tests__/registry-cycles.test.ts',
    'lib/__tests__/route-guards.test.ts',
    'lib/__tests__/route-no-prisma.test.ts',
    'lib/security/__tests__/nonce-scope.test.ts',
    'lib/__tests__/script-db-guard.test.ts',
    'lib/__tests__/shared-layer.test.ts',
    'lib/__tests__/side-effect-imports.test.ts',
    'lib/__tests__/server-entry-imports.test.ts',
    'lib/__tests__/statblock-guard.test.ts',
    'lib/__tests__/statblock-write-guard.test.ts',
    'lib/__tests__/storage-deletes.test.ts',
    'lib/__tests__/system-core-imports.test.ts',
    'lib/__tests__/system-imports.test.ts',
    'lib/__tests__/system-install-entries.test.ts',
    'lib/__tests__/system-literals.test.ts',
    'lib/__tests__/system-owned-namespaces.test.ts',
    'lib/__tests__/system-surface.test.ts',
    'lib/__tests__/system-vocab.test.ts',
    'lib/__tests__/ui-layers.test.ts',
    'lib/__tests__/upload-ticket-limits.test.ts',
    'lib/__tests__/type-escapes.test.ts',
    'lib/__tests__/ui-scale.test.ts',
    'lib/__tests__/unbounded-lists.test.ts',
    'lib/__tests__/utils-no-server-imports.test.ts',
    'lib/__tests__/webgl-openers.test.ts',
    'lib/i18n/__tests__/route-namespaces.test.ts',
    'lib/i18n/__tests__/route-scopes-model.test.ts',
    'lib/i18n/__tests__/route-scopes-systems.test.ts',
    'lib/i18n/scopes/__tests__/route-scopes.test.ts',
    'lib/i18n/__tests__/scope-size.test.ts',
    'lib/i18n/__tests__/translator-args.test.ts',
    'lib/server/__tests__/error-literals.test.ts',
    'lib/utils/battle/__tests__/no-system-keys.test.ts',
    'lib/utils/battle/pipeline/__tests__/layering.test.ts',
    'lib/utils/battle/view/__tests__/no-direct-isdm.test.ts',
    'lib/utils/compendium-import/__tests__/client-imports.test.ts',
    'lib/utils/rules/systems/__tests__/eslint-isolation.test.ts',
];

export const TEST_EXCLUDE = [
    '**/node_modules/**',
    '**/dist/**',
    '**/.next/**',
    '.claude/**',
    '.superpowers/**',
    // need a local database: pnpm test:integration, the `integration` job in CI
    '**/*.integration.test.ts',
];

// module-cache tricks that only work with a fresh module graph per file; timer/global/env stubs are undone by vitest-setup.ts afterAll
const NEEDS_ISOLATION =
    /\bvi\.(mock|doMock|unmock|doUnmock|hoisted|resetModules|importMock|importActual)\(/;

const MUTATES_ENV =
    /process\.env(\.\w+|\[[^\]]+\])\s*=(?!=)|delete process\.env/;

const DOM_ENV = /@vitest-environment\s+happy-dom/;

const SKIP_DIRS = new Set([
    'node_modules',
    'dist',
    '.next',
    '.claude',
    '.superpowers',
    '.git',
]);

function listTestFiles(root: string): string[] {
    const files: string[] = [];

    const walk = (dir: string) => {
        for (const entry of fs.readdirSync(path.join(root, dir), {
            withFileTypes: true,
        })) {
            const rel = dir ? `${dir}/${entry.name}` : entry.name;

            if (entry.isDirectory()) {
                if (!SKIP_DIRS.has(entry.name)) walk(rel);
            } else if (
                /\.test\.tsx?$/.test(entry.name) &&
                !entry.name.endsWith('.integration.test.ts')
            ) {
                files.push(rel);
            }
        }
    };

    walk('');

    return files.sort();
}

export type TestBuckets = {
    unit: string[];
    dom: string[];
    isolated: string[];
    ratchets: string[];
};

export function classifyTests(root: string): TestBuckets {
    const ratchets = new Set(RATCHET_TESTS);

    const buckets: TestBuckets = {
        unit: [],
        dom: [],
        isolated: [],
        ratchets: [],
    };

    const files = listTestFiles(root);

    const missing = RATCHET_TESTS.filter((f) => !files.includes(f));

    if (missing.length)
        throw new Error(
            `RATCHET_TESTS lists missing files: ${missing.join(', ')}`
        );

    for (const file of files) {
        if (ratchets.has(file)) {
            buckets.ratchets.push(file);
            continue;
        }

        const source = fs.readFileSync(path.join(root, file), 'utf8');

        if (NEEDS_ISOLATION.test(source) || MUTATES_ENV.test(source))
            buckets.isolated.push(file);
        else if (DOM_ENV.test(source)) buckets.dom.push(file);
        else if (/@vitest-environment/.test(source))
            buckets.isolated.push(file);
        else buckets.unit.push(file);
    }

    return buckets;
}
