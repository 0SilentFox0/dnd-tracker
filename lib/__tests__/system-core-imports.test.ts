import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
    coreImportsOf,
    countCoreImports,
    kitEntryFiles,
    scanCoreImports,
    unusedKitExports,
} from '@/scripts/shared/system-core-imports';
import { readCoreImportsExempt } from '@/scripts/shared/system-ratchet';

describe('system core-imports ratchet', () => {
    const exempt: Record<string, number> = Object.assign(
        {},
        ...Object.values(readCoreImportsExempt())
    );

    it('counts match the recorded numbers exactly', () => {
        const byLayer = countCoreImports();

        expect(Object.keys(readCoreImportsExempt()).sort()).toEqual(
            Object.keys(byLayer).sort()
        );

        const found: Record<string, number> = Object.assign(
            {},
            ...Object.values(byLayer)
        );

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

        expect(countCoreImports(records)).toEqual({
            'rules+server': { [file]: 1 },
        });
    });

    it('allows kit, shared roots and system-internal paths', () =>
        expect(
            coreImportsOf(
                'systems/fake/server/new.ts',
                [
                    "import a from '@/lib/utils/battle/kit';",
                    "import b from '@/lib/server/systems/kit';",
                    "import c from '@/systems/wfrp/rules/x';",
                    "import d from '@/types/battle';",
                    "import e from '@/lib/constants/abilities';",
                    "import f from '@/lib/utils/systems-kit/hero';",
                    "import type g from '@/messages/uk/gameTerms.json';",
                ].join('\n')
            )
        ).toEqual([]));

    it('allows the choice engine by its index only', () =>
        expect(
            coreImportsOf(
                'systems/fake/rules/new.ts',
                [
                    "import a from '@/lib/utils/characters/choices';",
                    "import b from '@/lib/utils/characters/choices/columns';",
                ].join('\n')
            )
        ).toEqual(['@/lib/utils/characters/choices/columns']));

    it('a relative path out of the system is the same import', () =>
        expect(
            coreImportsOf(
                'systems/fake/rules/new.ts',
                [
                    "import a from '../../../lib/utils/battle/some-deep-path';",
                    "import b from '../server/x';",
                    "import c from './y';",
                    "import d from '../../wfrp/rules/x';",
                    "import e from 'zod';",
                ].join('\n')
            )
        ).toEqual(['@/lib/utils/battle/some-deep-path']));

    it.each([
        "const x = require('@/lib/server/battles/x');",
        "import(/* c */ '@/lib/server/battles/x');",
        "import x from '@/types/../lib/server/battles/x';",
    ])('sees %s', (source) =>
        expect(coreImportsOf('systems/fake/rules/new.ts', source)).toEqual([
            '@/lib/server/battles/x',
        ])
    );

    it('counts every layer and the root files on their own', () => {
        const source = "import { x } from '@/lib/utils/battle/deep';";

        const files = ['ui/X.tsx', 'hooks/useX.ts', 'api/x.ts', 'index.ts'].map(
            (f) => `systems/fake/${f}`
        );

        expect(countCoreImports(scanCoreImports(files, () => source))).toEqual({
            ui: { 'systems/fake/ui/X.tsx': 1 },
            hooks: { 'systems/fake/hooks/useX.ts': 1 },
            api: { 'systems/fake/api/x.ts': 1 },
            root: { 'systems/fake/index.ts': 1 },
        });
    });

    it('the hooks kit serves ui and hooks, the api kit serves api and hooks', () => {
        const source = [
            "import { useCampaignRules } from '@/lib/hooks/systems-kit';",
            "import { campaignPost } from '@/lib/api/systems-kit';",
        ].join('\n');

        const left = (layer: string) =>
            coreImportsOf(`systems/fake/${layer}/x.ts`, source);

        expect(left('hooks')).toEqual([]);
        expect(left('ui')).toEqual(['@/lib/api/systems-kit']);
        expect(left('api')).toEqual(['@/lib/hooks/systems-kit']);
        expect(left('rules')).toHaveLength(2);
    });

    it('the server kit is refused where code reaches the client', () => {
        const source = [
            "import { a } from '@/lib/server/systems/kit';",
            "import { b } from '@/lib/server/systems/kit/deeper';",
        ].join('\n');

        for (const layer of ['rules', 'ui', 'hooks', 'api'])
            expect(
                coreImportsOf(`systems/fake/${layer}/x.ts`, source),
                layer
            ).toHaveLength(2);

        expect(coreImportsOf('systems/fake/server/x.ts', source)).toEqual([]);
    });

    it('the UI kits are free for ui and hooks only', () => {
        const source = [
            "import { Button } from '@/components/ui/button';",
            "import { cn } from '@/lib/utils';",
            "import { CombatRow } from '@/components/character-profile/combat/CombatRow';",
        ].join('\n');

        expect(coreImportsOf('systems/fake/ui/X.tsx', source)).toEqual([]);
        expect(coreImportsOf('systems/fake/rules/x.ts', source)).toHaveLength(
            3
        );
    });
});

describe('system kit entries', () => {
    it('a kit export that no system reads does not exist', () =>
        expect(unusedKitExports()).toEqual([]));

    it('an entry holds re-exports only', () =>
        expect(
            kitEntryFiles().filter((file) =>
                /^(?!export\b|\/\/|\s|}).+/m.test(
                    fs.readFileSync(file, 'utf8')
                )
            )
        ).toEqual([]));
});
