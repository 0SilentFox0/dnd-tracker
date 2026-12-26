import { describe, expect, it } from 'vitest';

import { FEAT_MECHANICS } from '../overrides/feats';

import '@/lib/test/install-systems';
import { AbilitySchema } from '@/lib/utils/abilities/schema';

const abilities = (slug: string) =>
    (FEAT_MECHANICS[`srd-2024_${slug}`].abilities ?? []).map((a) => ({
        id: a.id,
        name: a.name,
        ...a.core,
    }));

describe('p11d feats', () => {
    it.each(['boon-of-the-night-spirit', 'grappler'])(
        '%s abilities pass the ability schema',
        (slug) => {
            for (const a of abilities(slug))
                expect({
                    id: a.id,
                    issues: AbilitySchema.safeParse(a).error?.issues,
                }).toEqual({ id: a.id, issues: undefined });
        }
    );

    it('night spirit resists all damage but psychic and radiant', () => {
        const flags = abilities('boon-of-the-night-spirit')
            .find((a) => a.id === 'shadowy-form-turn')!
            .effects.filter((e) => e.kind === 'flag');

        expect(flags).toHaveLength(11);

        const types = flags.map(
            (f) => (f as { damageType: string }).damageType
        );

        expect(types).not.toContain('psychic');
        expect(types).not.toContain('radiant');
    });
});
