import { describe, expect, it } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({ prisma: {} }));

import { systemServerOf } from '@/lib/server/systems/registry';
import { type Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rules = (system: Ruleset['system']): Ruleset => ({
    ...DEFAULT_RULES,
    system,
});

const equipped = [
    { artifactId: 'a1', setId: 's1' },
    { artifactId: 'a2', setId: 's1' },
] as never;

const context = {
    ext: {
        artifactsets: {
            artifactSetsById: {
                s1: {
                    id: 's1',
                    name: 'Set',
                    icon: null,
                    setBonus: { x: 1 },
                    abilities: [],
                },
            },
            artifactSetMemberIds: { s1: ['a1', 'a2'] },
        },
    },
} as never;

const loadAll = async (r: Ruleset) =>
    Promise.all(
        (systemServerOf(r).participant?.characterRefs ?? []).map((load) =>
            load({ equipped, campaignId: 'c1', context })
        )
    );

describe('artifactsets module on d20', () => {
    it('bare dnd5e has no loaders and only the context preparers of the base', () => {
        const { participant } = systemServerOf(rules({ key: 'dnd5e' }));

        expect(participant?.characterRefs).toBeUndefined();
        expect(participant?.prepareContext).toHaveLength(2);
    });

    it('with the module and on homm the completed set progress is loaded', async () => {
        for (const system of [
            { key: 'dnd5e', modules: ['artifactsets'] },
            { key: 'homm' },
        ]) {
            const [loaded] = await loadAll(rules(system));

            expect(loaded.completed?.progress).toMatchObject([
                { setId: 's1', have: 2, total: 2, complete: true },
            ]);
        }

        expect(
            systemServerOf(rules({ key: 'homm' })).participant?.prepareContext
        ).toHaveLength(4);
    });
});
