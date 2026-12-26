import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const loadRules = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/campaigns/rules/rules', () => ({ loadRules }));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import {
    assertAbilitiesFit,
    assertCampaignEffects,
    assertEffectsInComposition,
    assertLimitsInComposition,
    foreignPartsOf,
    storedEffectOwners,
} from '@/lib/server/content/traits-guard';
import { dropForeignConditions } from '@/lib/server/content/traits-guard';
import { ownershipOf } from '@/lib/utils/abilities/registry/effects/ownership';
import type { Actor } from '@/lib/utils/api/access/actor';

const own = ownershipOf([], { moraleChance: 'morale' });

const ability = (effect: { kind: string; [k: string]: unknown }) => [
    { effects: [effect] },
];

const morale = ability({ kind: 'flag', flag: 'moraleChance', value: 10 });

describe('assertEffectsInComposition', () => {
    it('rejects a wfrp effect in dnd5e with 422', () => {
        expect(() =>
            assertEffectsInComposition(
                { key: 'dnd5e' },
                ability({ kind: 'wfrpWard', value: 9 })
            )
        ).toThrowError(
            expect.objectContaining({
                message: API_ERRORS.EFFECT_OUTSIDE_COMPOSITION,
                status: 422,
            })
        );
    });

    it('rejects an unknown standard condition for the system with CONDITION_UNKNOWN', () => {
        const blind = ability({
            kind: 'applyCondition',
            condition: 'blinded',
        });

        expect(() =>
            assertEffectsInComposition({ key: 'wfrp' }, blind)
        ).toThrowError(
            expect.objectContaining({
                message: API_ERRORS.CONDITION_UNKNOWN,
                status: 422,
            })
        );
        expect(() =>
            assertEffectsInComposition({ key: 'dnd5e' }, blind)
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition({ key: 'wfrp' }, blind, blind)
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition(
                { key: 'wfrp' },
                ability({ kind: 'applyCondition', condition: 'custom:x' })
            )
        ).not.toThrow();
    });

    it('checks conditionImmunity keys like applyCondition', () => {
        const immune = (conditions: unknown) =>
            ability({ kind: 'flag', flag: 'conditionImmunity', conditions });

        expect(() =>
            assertEffectsInComposition({ key: 'wfrp' }, immune(['blinded']))
        ).toThrowError(
            expect.objectContaining({ message: API_ERRORS.CONDITION_UNKNOWN })
        );
        expect(() =>
            assertEffectsInComposition(
                { key: 'wfrp' },
                immune(['custom:x', 'fear'])
            )
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition({ key: 'wfrp' }, immune('all'))
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition(
                { key: 'wfrp' },
                immune(['blinded']),
                immune(['blinded'])
            )
        ).not.toThrow();
    });

    it('accepts a wfrp effect in wfrp and a core effect anywhere', () => {
        expect(() =>
            assertEffectsInComposition(
                { key: 'wfrp' },
                ability({ kind: 'wfrpWard', value: 9 })
            )
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition(
                { key: 'dnd5e' },
                ability({ kind: 'heal' })
            )
        ).not.toThrow();
    });

    it('morale flag passes in dnd5e + morale', () => {
        expect(() =>
            assertEffectsInComposition(
                { key: 'dnd5e', modules: ['morale'] },
                morale,
                [],
                own
            )
        ).not.toThrow();
    });

    it('morale flag in bare dnd5e → 422', () => {
        expect(() =>
            assertEffectsInComposition(
                { key: 'dnd5e', modules: [] },
                morale,
                [],
                own
            )
        ).toThrowError(expect.objectContaining({ status: 422 }));
    });

    it('looks inside randomOf options', () => {
        expect(() =>
            assertEffectsInComposition(
                { key: 'dnd5e' },
                ability({
                    kind: 'randomOf',
                    options: [{ kind: 'wfrpWard', value: 9 }],
                })
            )
        ).toThrowError(expect.objectContaining({ status: 422 }));
    });

    it('real registry: morale flag needs the morale module', () => {
        expect(() =>
            assertEffectsInComposition({ key: 'dnd5e' }, morale)
        ).toThrowError(expect.objectContaining({ status: 422 }));
        expect(() =>
            assertEffectsInComposition(
                { key: 'dnd5e', modules: ['morale'] },
                morale
            )
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition({ key: 'homm' }, morale)
        ).not.toThrow();
    });

    it('real registry: d20 proficiency flags are rejected outside a d20 base', () => {
        expect(() =>
            assertEffectsInComposition(
                { key: 'wfrp' },
                ability({
                    kind: 'flag',
                    flag: 'saveProficiency',
                    abilities: ['wisdom'],
                })
            )
        ).toThrowError(expect.objectContaining({ status: 422 }));
    });
});

describe('update keeps legacy effects', () => {
    const bare = { key: 'dnd5e' };

    it('existing morale flag: resubmitting it passes, adding a new morale flag fails', () => {
        expect(() =>
            assertEffectsInComposition(bare, morale, morale)
        ).not.toThrow();
        expect(() =>
            assertEffectsInComposition(
                bare,
                [
                    ...morale,
                    ...ability({ kind: 'flag', flag: 'minMorale', value: 1 }),
                ],
                morale
            )
        ).toThrowError(expect.objectContaining({ status: 422 }));
    });

    it('storedEffectOwners tolerates garbage', () => {
        expect(storedEffectOwners(null)).toEqual([]);
        expect(
            storedEffectOwners([null, { effects: [] }, { name: 'x' }])
        ).toEqual([{ effects: [] }]);
    });
});

const mkActor = (campaignId = 'c1'): Actor => ({
    campaignId,
    userId: 'u1',
    isDM: true,
    via: 'session',
    scopes: null,
});

const rulesOf = (key: string) => ({ system: { key } });

describe('assertCampaignEffects', () => {
    beforeEach(() => {
        loadRules.mockReset();
    });

    it('uses the system of the campaign the row is written to', async () => {
        loadRules.mockResolvedValue(rulesOf('dnd5e'));
        await expect(
            assertCampaignEffects(mkActor(), morale)
        ).rejects.toMatchObject({ status: 422 });

        loadRules.mockResolvedValue(rulesOf('homm'));
        await expect(
            assertCampaignEffects(mkActor(), morale)
        ).resolves.toBeUndefined();
    });

    it('an unknown campaign rejects with the loader error', async () => {
        loadRules.mockRejectedValue(
            new ContentError(API_ERRORS.CAMPAIGN_NOT_FOUND, 404)
        );
        await expect(
            assertCampaignEffects(mkActor('gone'), morale)
        ).rejects.toMatchObject({
            message: API_ERRORS.CAMPAIGN_NOT_FOUND,
            status: 404,
        });
    });

    it('skips the rules load when there are no abilities', async () => {
        await assertCampaignEffects(mkActor(), undefined);
        expect(loadRules).not.toHaveBeenCalled();
    });

    it('loads rules once for repeated calls with the same actor', async () => {
        loadRules.mockResolvedValue(rulesOf('homm'));

        const actor = mkActor();

        await assertCampaignEffects(actor, morale);
        await assertCampaignEffects(actor, morale);
        expect(loadRules).toHaveBeenCalledTimes(1);
    });

    it('loads rules per actor for different actors', async () => {
        loadRules.mockResolvedValue(rulesOf('homm'));
        await assertCampaignEffects(mkActor(), morale);
        await assertCampaignEffects(mkActor(), morale);
        expect(loadRules).toHaveBeenCalledTimes(2);
    });
});

describe('assertLimitsInComposition', () => {
    const limited = (limits: object) => [
        { effects: [{ kind: 'note', text: 'x' }], limits },
    ];

    const refused = expect.objectContaining({
        message: API_ERRORS.LIMIT_OUTSIDE_COMPOSITION,
        status: 422,
    });

    const perRest = limited({ perRest: { rest: 'long', uses: 1 } });

    const legendary = limited({ legendaryCost: 1 });

    const lair = limited({ lair: true });

    it('wfrp refuses rests, legendary and lair actions, keeps its own limits', () => {
        for (const abilities of [perRest, legendary, lair])
            expect(() =>
                assertLimitsInComposition({ key: 'wfrp' }, abilities)
            ).toThrowError(refused);

        expect(() =>
            assertLimitsInComposition(
                { key: 'wfrp' },
                limited({ perBattle: 1, cooldownRounds: 2, chance: 50 })
            )
        ).not.toThrow();
    });

    it('dnd5e takes them all, the bare base all but the lair', () => {
        for (const abilities of [perRest, legendary, lair])
            expect(() =>
                assertLimitsInComposition({ key: 'dnd5e' }, abilities)
            ).not.toThrow();

        for (const abilities of [perRest, legendary])
            expect(() =>
                assertLimitsInComposition({ key: 'd20' }, abilities)
            ).not.toThrow();

        expect(() =>
            assertLimitsInComposition({ key: 'd20' }, lair)
        ).toThrowError(refused);
    });

    it('a limit the stored row already carries is accepted, another one is not', () => {
        expect(() =>
            assertLimitsInComposition({ key: 'wfrp' }, perRest, perRest)
        ).not.toThrow();
        expect(() =>
            assertLimitsInComposition({ key: 'wfrp' }, legendary, perRest)
        ).toThrowError(refused);
    });

    it('assertCampaignEffects refuses them too', async () => {
        loadRules.mockResolvedValue({ system: { key: 'wfrp' } });
        await expect(
            assertCampaignEffects(mkActor(), perRest)
        ).rejects.toMatchObject({
            message: API_ERRORS.LIMIT_OUTSIDE_COMPOSITION,
        });
        await assertCampaignEffects(mkActor(), perRest, perRest);
    });
});

describe('assertTempHpInSystem', () => {
    const refused = expect.objectContaining({
        message: API_ERRORS.TEMP_HP_UNSUPPORTED,
        status: 422,
    });

    const temp = ability({ kind: 'tempHp', amount: 5 });

    const needy = [
        temp,
        ability({ kind: 'hot', healPerRound: 1, temp: true }),
        ability({ kind: 'transform', hpMode: 'tempHp' }),
        ability({ kind: 'randomOf', options: [{ kind: 'tempHp', amount: 5 }] }),
    ];

    it('a base without them takes no new effect that needs them', () => {
        for (const abilities of needy) {
            expect(() =>
                assertAbilitiesFit({ key: 'wfrp' }, abilities)
            ).toThrowError(refused);

            for (const key of ['dnd5e', 'd20'])
                expect(() =>
                    assertAbilitiesFit({ key }, abilities)
                ).not.toThrow();
        }

        expect(() =>
            assertAbilitiesFit(
                { key: 'wfrp' },
                ability({ kind: 'hot', healPerRound: 1 })
            )
        ).not.toThrow();
    });

    it('a stored row keeps its own', () => {
        expect(() =>
            assertAbilitiesFit({ key: 'wfrp' }, temp, temp)
        ).not.toThrow();
    });
});

describe('assertSavesInSystem', () => {
    const refused = expect.objectContaining({
        message: API_ERRORS.SAVES_UNSUPPORTED,
        status: 422,
    });

    const note = { kind: 'note', text: 'x' };

    const initial = [
        { effects: [note], save: { ability: 'constitution', dc: 13 } },
    ];

    const saving = [
        initial,
        ability({ kind: 'repeatSave', target: 'self', match: 'grant' }),
        ability({ kind: 'flag', flag: 'saveAdvantage', abilities: 'all' }),
        ability({
            kind: 'applyCondition',
            condition: 'skip_action',
            saveEnds: { ability: 'wisdom' },
        }),
        ability({
            kind: 'randomOf',
            options: [{ kind: 'breakConcentration', save: { ability: 'wisdom' } }],
        }),
    ];

    it('a base without saves takes no new one', () => {
        for (const abilities of saving) {
            expect(() =>
                assertAbilitiesFit({ key: 'wfrp' }, abilities)
            ).toThrowError(refused);

            for (const key of ['dnd5e', 'homm', 'd20'])
                expect(() =>
                    assertAbilitiesFit({ key }, abilities)
                ).not.toThrow();
        }

        expect(() =>
            assertAbilitiesFit({ key: 'wfrp' }, [{ effects: [note] }])
        ).not.toThrow();
    });

    it('a stored one is accepted unchanged, one of another kind is not', () => {
        for (const abilities of saving)
            expect(() =>
                assertAbilitiesFit({ key: 'wfrp' }, abilities, abilities)
            ).not.toThrow();

        expect(() =>
            assertAbilitiesFit({ key: 'wfrp' }, saving[1], initial)
        ).toThrowError(refused);
    });
});

describe('assertSlotsInSystem', () => {
    const refused = expect.objectContaining({
        message: API_ERRORS.SLOTS_UNSUPPORTED,
        status: 422,
    });

    const slotted = [
        ability({ kind: 'restoreSpellSlot', count: 1 }),
        ability({ kind: 'drainSpellSlot', count: 1, target: 'eventTarget' }),
        ability({
            kind: 'randomOf',
            options: [{ kind: 'restoreSpellSlot', count: 1 }],
        }),
    ];

    it('a base without spell slots takes no new effect on them', () => {
        for (const abilities of slotted) {
            expect(() =>
                assertAbilitiesFit({ key: 'wfrp' }, abilities)
            ).toThrowError(refused);
            expect(() =>
                assertAbilitiesFit({ key: 'wfrp' }, abilities, abilities)
            ).not.toThrow();

            for (const key of ['dnd5e', 'homm', 'd20'])
                expect(() =>
                    assertAbilitiesFit({ key }, abilities)
                ).not.toThrow();
        }
    });
});

describe('foreignPartsOf', () => {
    const imp = {
        name: 'Ogre',
        abilities: [
            {
                effects: [
                    { kind: 'restoreSpellSlot' },
                    { kind: 'tempHp' },
                ],
                save: { ability: 'wisdom', dc: 13 },
                limits: { legendaryCost: 1, perBattle: 1 },
            },
        ],
    };

    it('names what an imported row brings that the rules cannot play', () => {
        expect(foreignPartsOf({ key: 'wfrp' }, [imp, { name: 'Rat' }])).toEqual(
            [
                {
                    name: 'Ogre',
                    parts: ['legendaryCost', 'save', 'restoreSpellSlot', 'tempHp'],
                },
            ]
        );
        expect(foreignPartsOf({ key: 'dnd5e' }, [imp])).toEqual([]);
    });
});

describe('dropForeignConditions', () => {
    const mixed = [
        {
            effects: [
                { kind: 'applyCondition', condition: 'blinded' },
                { kind: 'applyCondition', condition: 'custom:x' },
                {
                    kind: 'flag',
                    flag: 'conditionImmunity',
                    conditions: ['blinded', 'fear'],
                },
            ],
        },
    ];

    it('drops 5e conditions in wfrp without failing the import', async () => {
        const out = dropForeignConditions({ key: 'wfrp' }, mixed);

        expect(out.dropped).toBe(2);
        expect(out.abilities?.[0].effects).toEqual([
            { kind: 'applyCondition', condition: 'custom:x' },
            { kind: 'flag', flag: 'conditionImmunity', conditions: ['fear'] },
        ]);
        expect(() =>
            assertEffectsInComposition({ key: 'wfrp' }, out.abilities)
        ).not.toThrow();
    });

    it('leaves dnd5e unchanged', async () => {
        expect(dropForeignConditions({ key: 'dnd5e' }, mixed)).toEqual({
            abilities: mixed,
            dropped: 0,
        });
    });
});
