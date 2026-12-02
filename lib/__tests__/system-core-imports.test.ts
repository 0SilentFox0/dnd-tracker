import { describe, expect, it } from 'vitest';

import {
    coreImportsOf,
    countCoreImports,
    scanCoreImports,
} from '@/scripts/shared/system-core-imports';
import { readCoreImportsExempt } from '@/scripts/shared/system-ratchet';

describe('system core-imports ratchet', () => {
    const exempt = readCoreImportsExempt();

    it('counts match the recorded numbers exactly', () => {
        const found = countCoreImports();

        const problems = [
            ...Object.entries(found)
                .filter(([file, n]) => n > (exempt[file] ?? 0))
                .map(
                    ([file, n]) =>
                        `new core imports: ${file} has ${n}, allowed ${exempt[file] ?? 0}`
                ),
            ...Object.entries(exempt)
                .filter(([file, max]) => (found[file] ?? 0) < max)
                .map(
                    ([file, max]) =>
                        `lower the entry: ${file} has ${found[file] ?? 0}, recorded ${max}`
                ),
        ];

        expect(problems).toEqual([]);
    });

    it('a new system file importing a disallowed core path grows the count', () => {
        const file = 'systems/fake/rules/new.ts';

        const records = scanCoreImports(
            [file],
            () =>
                "import { x } from '@/lib/utils/battle/some-deep-path';\nimport { y } from '@/lib/utils/battle/kit';"
        );

        const found = countCoreImports(records);

        expect(found[file]).toBe(1);
        expect(found[file]).toBeGreaterThan(exempt[file] ?? 0);
    });

    it('allows kit, shared roots and system-internal paths', () =>
        expect(
            coreImportsOf(
                [
                    "import a from '@/lib/utils/battle/kit';",
                    "import b from '@/lib/server/systems/kit';",
                    "import c from '@/systems/wfrp/rules/x';",
                    "import d from '@/types/battle';",
                    "import e from '@/lib/constants/abilities';",
                ].join('\n')
            )
        ).toEqual([]));
});
