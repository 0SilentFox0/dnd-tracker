import { describe, expect, it } from 'vitest';

import { collectCharacterAbilities } from '@/lib/utils/abilities/build/collect';
import { composition } from '@/lib/utils/rules/systems/catalog';

const ability = {
    id: 'rage-bonus',
    name: 'Bonus',
    trigger: { event: 'passive' as const },
    effects: [
        {
            kind: 'modifyStat' as const,
            stat: 'armor' as const,
            flat: 2,
        },
    ],
};

describe('collectCharacterAbilities + choice groups', () => {
    it('resolves group abilities with their source; no groups → same as before', () => {
        const out = collectCharacterAbilities(
            {
                skills: [],
                race: null,
                artifacts: [],
                completedSets: [],
                choiceGroups: [
                    {
                        source: { type: 'feat', id: 'f1', name: 'Alert' },
                        abilities: [ability],
                    },
                ],
            },
            composition({ key: 'homm' })
        );

        expect(out).toHaveLength(1);
        expect(out[0]).toMatchObject({
            source: { type: 'feat', id: 'f1' },
            effects: [{ flat: 2 }],
        });
        expect(
            collectCharacterAbilities(
                { skills: [], race: null, artifacts: [], completedSets: [] },
                composition({ key: 'homm' })
            )
        ).toEqual([]);
    });
});
