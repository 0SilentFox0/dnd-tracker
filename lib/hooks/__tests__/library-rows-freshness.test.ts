import { QueryClient, type QueryKey } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import type { ContentKind } from '@/lib/constants/content/kinds';
import { artifactKeys } from '@/lib/hooks/artifacts/keys';
import { importInvalidateKeys } from '@/lib/hooks/content-import/keys';
import { spellKeys } from '@/lib/hooks/spells/keys';
import { unitKeys, unitWriteKeys } from '@/lib/hooks/units/keys';

const ROWS = {
    spells: spellKeys.rows('c'),
    units: unitKeys.rows('c'),
    artifacts: artifactKeys.rows('c'),
};

async function staleAfter(rows: QueryKey, keys: QueryKey[]) {
    const client = new QueryClient();

    client.setQueryData(rows, []);

    for (const queryKey of keys)
        await client.invalidateQueries({ queryKey });

    return client.getQueryState(rows)?.isInvalidated;
}

// writes invalidate the full lists; the rows of the library pages must go with them
describe('library rows are invalidated with their full list', () => {
    it.each([
        ['spells', 'spells'],
        ['spell-groups', 'spells'],
        ['units', 'units'],
        ['races', 'units'],
        ['artifacts', 'artifacts'],
    ] as const)('import or copy of %s', async (kind, domain) => {
        const keys = importInvalidateKeys('c', kind as ContentKind);

        expect(await staleAfter(ROWS[domain], keys)).toBe(true);
    });

    it.each([
        ['spell delete, bulk delete, group change', 'spells', [spellKeys.list('c')]],
        ['unit delete, bulk delete, race change', 'units', unitWriteKeys('c')],
        ['artifact create, edit, delete, set change', 'artifacts', [artifactKeys.list('c')]],
    ] as const)('%s', async (_, domain, keys) => {
        expect(await staleAfter(ROWS[domain], [...keys])).toBe(true);
    });
});
