import { describe, expect, it } from 'vitest';

import { compendiumServerOf } from '../system';

import { ruleSystemOf } from '@/lib/utils/rules/systems';

const rulesOf = (key: string) => ({ system: { key } });

describe('compendium adapters of a campaign', () => {
    it.each(['dnd5e', 'homm'])(
        '%s reads the 5etools format, the version finds earlier imports',
        async (key) => {
            const compendium = await compendiumServerOf(rulesOf(key));

            expect(compendium.version).toBe('5etools-2');
            expect(ruleSystemOf(rulesOf(key)).compendium).toBe(true);
        }
    );

    it('wfrp has none', async () => {
        await expect(compendiumServerOf(rulesOf('wfrp'))).rejects.toMatchObject(
            { code: 'COMPENDIUM_UNSUPPORTED' }
        );
        expect(ruleSystemOf(rulesOf('wfrp')).compendium).toBeUndefined();
    });
});
