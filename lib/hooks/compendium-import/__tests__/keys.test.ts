import { QueryClient,type QueryKey } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { compendiumKeys, compendiumWriteKeys } from '../keys';

import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { featKeys } from '@/lib/hooks/feats/keys';
import { scenarioKeys } from '@/lib/hooks/scenario/keys';
import { spellKeys } from '@/lib/hooks/spells/keys';
import { unitKeys } from '@/lib/hooks/units/keys';

const CACHED: Record<string, QueryKey> = {
    reports: compendiumKeys.reports('c', 0),
    units: unitKeys.list('c'),
    unit: unitKeys.detail('c', 'u'),
    unitProfile: unitKeys.profile('c', 'u'),
    otherCampaign: unitKeys.detail('other', 'u'),
    spells: spellKeys.list('c'),
    spell: spellKeys.detail('c', 's'),
    feats: featKeys.list('c'),
    sheet: characterKeys.sheet('c', 'h'),
    pages: scenarioKeys.list('c'),
    page: scenarioKeys.page('c', 'p'),
    rules: campaignKeys.rules('c'),
    members: campaignKeys.members('c'),
};

async function staleAfter(...args: Parameters<typeof compendiumWriteKeys>) {
    const client = new QueryClient();

    for (const key of Object.values(CACHED)) client.setQueryData(key, []);

    for (const queryKey of compendiumWriteKeys(...args))
        await client.invalidateQueries({ queryKey });

    return Object.keys(CACHED).filter(
        (name) => client.getQueryState(CACHED[name])?.isInvalidated
    );
}

describe('compendiumWriteKeys', () => {
    it.each([
        ['units', ['reports', 'units', 'unit']],
        ['spells', ['reports', 'spells', 'spell']],
        ['feats', ['reports', 'feats', 'sheet']],
        ['scenarioPages', ['reports', 'pages', 'page']],
    ] as const)(
        '%s: its lists and open records turn stale, nothing else',
        async (kind, stale) => {
            expect(await staleAfter('c', [kind])).toEqual(stale);
        }
    );

    it('patched rules are read again too', async () => {
        expect(await staleAfter('c', [], true)).toEqual(['reports', 'rules']);
    });

    it('a key shared by two kinds is listed once', () => {
        const keys = compendiumWriteKeys('c', ['races', 'units']).map((key) =>
            JSON.stringify(key)
        );

        expect(new Set(keys).size).toBe(keys.length);
    });
});
