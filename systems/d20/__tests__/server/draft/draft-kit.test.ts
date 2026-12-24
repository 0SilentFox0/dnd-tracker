import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SRD_RULES } from '../../fixtures/heroes';

import '@/lib/test/install-systems';
import { parseRules } from '@/lib/utils/rules/schema';
import { draftKit } from '@/systems/d20/server/draft/draft-kit';

const kit = { items: [{ artifact: 'srd_dagger', quantity: 1 }], gp: 5 };

const getCachedClasses = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/cache/reference-data', () => ({ getCachedClasses }));

const fighter = {
    id: 'fighter',
    name: 'Fighter',
    hitDie: 10,
    caster: 'none',
    savingThrows: [],
    proficiencies: {},
    skillChoices: {},
    columns: [],
    subclassLevel: 3,
    subclasses: [],
    features: [
        {
            level: 1,
            name: 'Kit',
            abilities: [],
            choices: [
                {
                    id: 'kit',
                    label: 'Kit',
                    level: 1,
                    count: 1,
                    kind: 'option',
                    atCreation: true,
                    options: [{ id: 'a', name: 'A', abilities: [], kit }],
                },
            ],
        },
    ],
};

const picked = [
    { classId: 'fighter', level: 1, choices: { kit: [{ id: 'a' }] } },
];

describe('draftKit', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getCachedClasses.mockResolvedValue([fighter]);
    });

    it('reads the picked kit of the locked draft', async () => {
        const kitOf = await draftKit({ campaignId: 'c1', rules: SRD_RULES });

        expect(kitOf({ classes: picked })).toEqual(kit);
        expect(
            kitOf({ classes: [{ classId: 'fighter', level: 1 }] })
        ).toBeNull();
    });

    it('without classes in the rules there is no kit and no read', async () => {
        const kitOf = await draftKit({
            campaignId: 'c1',
            rules: parseRules({ system: { key: 'dnd5e' } }),
        });

        expect(kitOf({ classes: picked })).toBeNull();
        expect(getCachedClasses).not.toHaveBeenCalled();
    });
});
