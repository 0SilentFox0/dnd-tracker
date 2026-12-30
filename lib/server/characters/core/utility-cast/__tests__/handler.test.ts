import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { requireCharacterAccess } from '@/lib/server/characters/access';
import { castUtilityFor } from '@/lib/server/characters/core/utility-cast/handler';
import { ContentError } from '@/lib/server/content/errors';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { hideScales } from '@/lib/utils/characters/resources/scales';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { scaleHero, scaleRules, SECRET } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { D20_DAMAGE_MODEL } from '@/systems/d20/rules/damage/model';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const spellFindFirst = vi.fn();

const concentratingFindMany = vi.fn();

const tx = {
    character: { update: vi.fn(), findMany: concentratingFindMany },
    campaign: { findUniqueOrThrow: vi.fn() },
};

const notifyPlayers = vi.fn();

vi.mock('@/lib/server/notifications/notify', () => ({
    notifyPlayers: (...a: unknown[]) => notifyPlayers(...a),
}));

const targetFindMany = vi.fn();

vi.mock('@/lib/db', () => ({
    prisma: {
        spell: { findFirst: (...a: unknown[]) => spellFindFirst(...a) },
        character: {
            findMany: (...a: unknown[]) => targetFindMany(...a),
            findUnique: async () => ({
                id: 'c',
                name: 'Hero',
                campaignId: 'camp',
                controlledBy: 'u',
                resources: {},
                inventory: null,
            }),
        },
        campaign: {
            findUnique: (args: MembersQuery) => campaignQuery(args),
        },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));

type MembersQuery = {
    select: { members?: { where?: { userId?: string; role?: string } } };
};

const sessionUserId = vi.fn();

vi.mock('@/lib/auth', () => ({ getSessionUserId: () => sessionUserId() }));

const MEMBERS = [
    { userId: 'dm', role: 'dm' },
    { userId: 'u', role: 'player' },
];

/** Answers as the database does: only the members the query asks for */
const campaignQuery = async ({ select }: MembersQuery) => {
    const where = select.members?.where ?? {};

    return {
        id: 'camp',
        kind: 'campaign',
        maxLevel: 20,
        rules: DEFAULT_RULES,
        allowPlayerEdit: true,
        demoOwnerId: null,
        dmUserId: 'dm',
        members: MEMBERS.filter(
            (m) =>
                (!where.userId || m.userId === where.userId) &&
                (!where.role || m.role === where.role)
        ),
    };
};

const writeCharacterLog = vi.fn();

vi.mock('@/lib/server/characters/log', () => ({
    writeCharacterLog: (...a: unknown[]) => writeCharacterLog(...a),
}));

const assertNotInActiveBattle = vi.fn();

vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: (...a: unknown[]) => assertNotInActiveBattle(...a),
}));

const lockCharacters = vi.fn();

vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: (...a: unknown[]) => lockCharacters(...a),
}));

vi.mock('@/lib/server/campaigns/lock', () => ({
    lockCampaignRow: vi.fn(),
}));

const assertSamePayment = vi.fn();

vi.mock('@/lib/server/characters/payment-guard', () => ({
    assertSamePayment: (...a: unknown[]) => assertSamePayment(...a),
}));

const prepareSpellTravel = vi.fn();

const commitSpellTravel = vi.fn();

const announceSpellTravel = vi.fn();

vi.mock('@/lib/server/characters/core/utility-cast/travel', () => ({
    prepareSpellTravel: (...a: unknown[]) => prepareSpellTravel(...a),
    commitSpellTravel: (...a: unknown[]) => commitSpellTravel(...a),
    announceSpellTravel: (...a: unknown[]) => announceSpellTravel(...a),
    travelLogOf: () => ({ markerName: 'Keep', companions: 1 }),
}));

const utilityCast = vi.fn();

vi.mock('@/lib/server/systems/lookup', async (orig) => ({
    ...(await orig<object>()),
    systemServerOf: () => ({
        utilityCast: utilityCast(),
        utilityCastKinds: ['wfrpCorruption'],
    }),
}));

const built = vi.fn();

vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: async () => ({ participant: built() }),
}));

const row = (over: Record<string, unknown> = {}) => ({
    id: 's1',
    name: 'Light',
    level: 1,
    groupId: null,
    icon: null,
    fx: null,
    ingredients: null,
    componentFlags: null,
    executionMode: 'utility',
    ...over,
});

const caster = (slots: Record<string, number> = { '1': 2 }) => {
    const p = createMockParticipant();

    return {
        ...p,
        abilities: { ...p.abilities, damageModel: D20_DAMAGE_MODEL },
        spellcasting: {
            ...p.spellcasting,
            knownSpells: ['s1'],
            spellSlots: Object.fromEntries(
                Object.entries(slots).map(([k, c]) => [
                    k,
                    { max: 3, current: c },
                ])
            ),
        },
    };
};

const rulesOf = (persist: boolean) => ({
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: persist },
});

const gate = (rules: unknown = rulesOf(true), isDM = false) =>
    ({
        access: { userId: 'u', isDM, campaign: { rules, maxLevel: 20 } },
        character: { id: 'c', name: 'Hero', campaignId: 'camp', resources: {} },
    }) as never;

describe('castUtilityFor', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        utilityCast.mockReturnValue(undefined);
        assertNotInActiveBattle.mockResolvedValue(undefined);
        spellFindFirst.mockResolvedValue(row());
        built.mockReturnValue(caster());
        lockCharacters.mockResolvedValue(
            new Map([['c', { resources: { slotsSpent: { '1': 1 } } }]])
        );
        tx.campaign.findUniqueOrThrow.mockResolvedValue({ gameMinutes: 100 });
        concentratingFindMany.mockResolvedValue([]);
    });

    it('spends a slot, persists it and logs spell_cast', async () => {
        const res = await castUtilityFor(gate(), { spellId: 's1' });

        const call = tx.character.update.mock.calls[0][0];

        expect(call.data.resources.slotsSpent).toEqual({ '1': 2 });
        expect(res.resources.slotsSpent).toEqual({ '1': 2 });
        expect(writeCharacterLog.mock.calls[0][1][0]).toMatchObject({
            kind: CharacterLogKind.SPELL_CAST,
            data: { spellId: 's1', castLevel: 1, spent: '1' },
        });
    });

    it('merges the system hook patch into the resources', async () => {
        const hook = vi.fn(() => ({ wfrpPending: { corruption: -2 } }));

        utilityCast.mockReturnValue(hook);

        const res = await castUtilityFor(gate(), { spellId: 's1' });

        expect(hook).toHaveBeenCalledWith(
            expect.objectContaining({
                sl: 0,
                resources: { slotsSpent: { '1': 1 } },
            })
        );
        expect(tx.character.update.mock.calls[0][0].data.resources).toEqual({
            slotsSpent: { '1': 2 },
            wfrpPending: { corruption: -2 },
        });
        expect(res.resources.wfrpPending).toEqual({ corruption: -2 });
    });

    it('without a system hook the handler behaves as before', async () => {
        utilityCast.mockReturnValue(undefined);

        await castUtilityFor(gate(), { spellId: 's1' });

        expect(tx.character.update.mock.calls[0][0].data.resources).toEqual({
            slotsSpent: { '1': 2 },
        });
    });

    describe('paid with a scale of the DM', () => {
        const hidden = (keep: 'always' | 'battle' = 'always') => ({
            ...scaleRules('dm', { keep }),
            outOfCombat: {
                ...DEFAULT_RULES.outOfCombat,
                persistResources: false,
            },
        });

        const sheetOf = (value: number) => ({
            resources: { scales: { doom: value } },
        });

        const casterWith = (value: number, rules = hidden()) => {
            const p = scaleHero(caster({}), rules);

            return {
                ...p,
                battleData: {
                    ...p.battleData,
                    scales: { doom: { value, min: -91, max: 97 } },
                },
            };
        };

        const gateOf = (rules: unknown) => {
            const g = gate(rules) as unknown as {
                character: { resources: unknown };
            };

            g.character.resources = sheetOf(83).resources;

            return g as never;
        };

        beforeEach(() => {
            built.mockReturnValue(casterWith(83));
            lockCharacters.mockResolvedValue(new Map([['c', sheetOf(83)]]));
        });

        it('moves a kept scale even where nothing else is kept', async () => {
            const res = await castUtilityFor(gateOf(hidden()), {
                spellId: 's1',
            });

            expect(
                tx.character.update.mock.calls[0][0].data.resources
            ).toEqual({ scales: { doom: 46 } });
            expect(
                JSON.stringify(hideScales(res, hidden()))
            ).not.toMatch(SECRET);
        });

        it('a scale of one battle costs nothing', async () => {
            built.mockReturnValue(casterWith(-91, hidden('battle')));

            await castUtilityFor(gateOf(hidden('battle')), { spellId: 's1' });

            expect(tx.character.update).not.toHaveBeenCalled();
        });

        it('a refusal names nothing', async () => {
            built.mockReturnValue(casterWith(-91));

            const error = await castUtilityFor(gateOf(hidden()), {
                spellId: 's1',
            }).catch((e) => e);

            expect(error).toMatchObject({
                status: 409,
                message: API_ERRORS.CAST_SCALE,
            });
            expect(error.params).toBeUndefined();
        });
    });

    describe('paid another way', () => {
        const layered = (hp = 30, used = 0) => {
            const p = caster({});

            return {
                ...p,
                combatStats: { ...p.combatStats, maxHp: 30, currentHp: hp },
                spellcasting: {
                    ...p.spellcasting,
                    layer: {
                        pay: 'mana' as const,
                        prices: [2, 3, 5, 6, 7, 9, 10, 11, 13],
                        healthPrices: [4, 6, 8, 10, 12, 14, 16, 18, 20],
                        shortfall: 'health' as const,
                        top: 1,
                        raise: false,
                    },
                },
                battleData: {
                    ...p.battleData,
                    pools: {
                        'pool:magic:mana': {
                            label: '',
                            max: 4,
                            rest: 'long' as const,
                        },
                    },
                    abilityUsage: {
                        'pool:magic:mana': { battle: used, round: 0, turn: 0 },
                    },
                },
            };
        };

        const written = () =>
            tx.character.update.mock.calls[0][0].data.resources;

        beforeEach(() => {
            built.mockReturnValue(layered());
            lockCharacters.mockResolvedValue(
                new Map([['c', { resources: { slotsSpent: { '1': 1 } } }]])
            );
        });

        it('spends the price in mana and keeps the slots spent', async () => {
            await castUtilityFor(gate(), { spellId: 's1' });

            expect(written()).toEqual({
                slotsSpent: { '1': 1 },
                charges: { 'pool:magic:mana': { used: 2, rest: 'long' } },
            });
        });

        it('pays health only when the body names it', async () => {
            await castUtilityFor(gate(), { spellId: 's1', slotKey: 'hp:1' });

            expect(written()).toEqual({ slotsSpent: { '1': 1 }, hp: 26 });
        });

        it('a shortage says what is missing', async () => {
            built.mockReturnValue(layered(30, 3));

            await expect(
                castUtilityFor(gate(), { spellId: 's1' })
            ).rejects.toMatchObject({
                status: 409,
                message: API_ERRORS.CAST_NOT_ENOUGH,
                params: { unit: 'abilityText.derived.castUnit.mana', need: 2, have: 1 },
            });
            expect(tx.character.update).not.toHaveBeenCalled();
        });

        it('409 when another cast emptied the reserve meanwhile', async () => {
            lockCharacters.mockResolvedValue(
                new Map([
                    [
                        'c',
                        {
                            resources: {
                                charges: {
                                    'pool:magic:mana': {
                                        used: 3,
                                        rest: 'long',
                                    },
                                },
                            },
                        },
                    ],
                ])
            );

            await expect(
                castUtilityFor(gate(), { spellId: 's1' })
            ).rejects.toMatchObject({
                status: 409,
                message: API_ERRORS.MAGIC_POOL_CHANGED,
            });
            expect(tx.character.update).not.toHaveBeenCalled();
        });
    });

    describe('the campaign roll for a spell', () => {
        const asked = (cost: 'full' | 'half' | 'none') => ({
            ...rulesOf(true),
            magicLayers: {
                ...DEFAULT_RULES.magicLayers,
                roll: {
                    bonus: 0,
                    atLeast: 11,
                    perLevel: 0,
                    fromLevel: 1,
                    rolls: 'player' as const,
                    onFail: { cost, effects: [] },
                },
            },
        });

        const hero = () => {
            const p = caster();

            return {
                ...p,
                basicInfo: { ...p.basicInfo, sourceType: 'character' as const },
            };
        };

        afterEach(() => vi.restoreAllMocks());

        it('the server rolls; a failure keeps the slot when it costs nothing', async () => {
            vi.spyOn(Math, 'random').mockReturnValue(0);
            built.mockReturnValue(hero());

            await castUtilityFor(gate(asked('none')), { spellId: 's1' });

            expect(tx.character.update).not.toHaveBeenCalled();
            expect(writeCharacterLog.mock.calls[0][1][0].data).toMatchObject({
                test: { success: false },
            });
        });

        it('a passed roll pays as usual', async () => {
            vi.spyOn(Math, 'random').mockReturnValue(0.99);
            built.mockReturnValue(hero());

            const res = await castUtilityFor(gate(asked('none')), {
                spellId: 's1',
            });

            expect(res.resources.slotsSpent).toEqual({ '1': 2 });
            expect(res.log.test).toMatchObject({ success: true });
        });
    });

    it('409 when the campaign has switched the payment, nothing is written', async () => {
        assertSamePayment.mockRejectedValueOnce(
            new ContentError(API_ERRORS.MAGIC_POOL_CHANGED, 409)
        );

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.MAGIC_POOL_CHANGED,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('a cantrip spends nothing', async () => {
        spellFindFirst.mockResolvedValue(row({ level: 0 }));

        await castUtilityFor(gate(), { spellId: 's1' });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).toHaveBeenCalledTimes(1);
    });

    it('a ritual of a ritual spell spends nothing', async () => {
        spellFindFirst.mockResolvedValue(row({ ritual: true }));

        await castUtilityFor(gate(), { spellId: 's1', ritual: true });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog.mock.calls[0][1][0].data.ritual).toBe(true);
    });

    it('rejects a ritual of a non-ritual spell', async () => {
        await expect(
            castUtilityFor(gate(), { spellId: 's1', ritual: true })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_NOT_RITUAL,
        });
    });

    it('409 with no free slot and leaves resources untouched', async () => {
        built.mockReturnValue(caster({ '1': 0 }));

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.OOC_CAST_NO_SLOT,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('persistResources off: logs without touching resources', async () => {
        const res = await castUtilityFor(gate(rulesOf(false)), {
            spellId: 's1',
        });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(res.resources).toEqual({ slotsSpent: { '1': 1 } });
        expect(writeCharacterLog).toHaveBeenCalledTimes(1);
        expect(writeCharacterLog.mock.calls[0][1][0].data).not.toHaveProperty(
            'spent'
        );
    });

    it('rejects a non-utility spell', async () => {
        spellFindFirst.mockResolvedValue(row({ executionMode: 'native' }));

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_NOT_UTILITY,
        });
    });

    it('rejects a spell the character does not know', async () => {
        built.mockReturnValue({
            ...caster(),
            spellcasting: { ...caster().spellcasting, knownSpells: [] },
        });

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_UNKNOWN_SPELL,
        });
    });

    it('409 during an active battle', async () => {
        assertNotInActiveBattle.mockRejectedValue(
            Object.assign(new Error('x'), { status: 409 })
        );

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({ status: 409 });
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('a DM casts for the character', async () => {
        await expect(
            castUtilityFor(gate(rulesOf(true), true), { spellId: 's1' })
        ).resolves.toBeDefined();
    });

    it('refuses a caster in armour without proficiency, as a battle does', async () => {
        const unarmoured = caster();

        built.mockReturnValue({
            ...unarmoured,
            abilities: {
                ...unarmoured.abilities,
                proficiencies: { armor: [], weapons: [] },
            },
            battleData: {
                ...unarmoured.battleData,
                equippedArtifacts: [
                    {
                        id: 'plate',
                        name: 'Plate',
                        slot: 'armor',
                        modifiers: [
                            { type: 'armorCategory', value: 'heavy' },
                            { type: 'armorBase', value: '18' },
                        ],
                    },
                ],
            },
        });

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.BATTLE_CASTER_ARMOR_NOT_PROFICIENT,
        });
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('upcast with no slot of that level is 409 and changes nothing', async () => {
        await expect(
            castUtilityFor(gate(), { spellId: 's1', castLevel: 3 })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.OOC_CAST_NO_SLOT,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('logs the level actually paid for an upcast', async () => {
        built.mockReturnValue(caster({ '1': 2, '2': 1 }));
        lockCharacters.mockResolvedValue(
            new Map([['c', { resources: { slotsSpent: {} } }]])
        );

        await castUtilityFor(gate(), { spellId: 's1', castLevel: 2 });

        expect(writeCharacterLog.mock.calls[0][1][0].data).toMatchObject({
            castLevel: 2,
            spent: '2',
        });
    });

    it('409 when the locked row shows the slot already spent', async () => {
        lockCharacters.mockResolvedValue(
            new Map([['c', { resources: { slotsSpent: { '1': 3 } } }]])
        );

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.OOC_CAST_NO_SLOT,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it.each([
        [true, 6],
        [false, 3],
    ])(
        'mana by weight, test passed %s: a level 0 spell takes %i',
        async (success, used) => {
            const tested = ruleSystemOf(WFRP_RULES).magic.tested!;

            const original = tested.castTest;

            tested.castTest = (ctx) => ({ ...original(ctx), success });
            built.mockImplementation(() => {
                const p = withWfrpState(createMockParticipant(), {});

                return {
                    ...p,
                    spellcasting: {
                        ...p.spellcasting,
                        knownSpells: ['s1'],
                        layer: {
                            pay: 'mana',
                            prices: [],
                            healthPrices: [],
                            shortfall: 'refuse',
                            top: 0,
                            raise: false,
                            weight: { perUnit: 1, healthPerUnit: 0.5 },
                            testFail: 'half',
                        },
                    },
                    battleData: {
                        ...p.battleData,
                        pools: {
                            'pool:magic:mana': {
                                label: '',
                                max: 24,
                                rest: 'long',
                            },
                        },
                    },
                };
            });
            spellFindFirst.mockResolvedValue(
                row({
                    level: 0,
                    casting: {
                        magic: { cn: 6, kind: 'arcane', overcast: null },
                    },
                })
            );
            lockCharacters.mockResolvedValue(new Map());

            try {
                await castUtilityFor(
                    gate({
                        ...WFRP_RULES,
                        outOfCombat: {
                            ...WFRP_RULES.outOfCombat,
                            persistResources: true,
                        },
                    }),
                    { spellId: 's1' }
                );
            } finally {
                tested.castTest = original;
            }

            expect(tx.character.update.mock.calls[0][0].data.resources).toEqual(
                {
                    charges: { 'pool:magic:mana': { used, rest: 'long' } },
                }
            );
        }
    );

    it('a tested system logs the test result', async () => {
        built.mockImplementation(() => {
            const p = withWfrpState(createMockParticipant(), {
                fortune: 2,
                fate: 2,
            });

            return {
                ...p,
                spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
            };
        });
        spellFindFirst.mockResolvedValue(
            row({
                level: 0,
                casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
            })
        );

        await castUtilityFor(gate({ ...WFRP_RULES }), { spellId: 's1' });

        expect(writeCharacterLog.mock.calls[0][1][0].data.test).toMatchObject({
            success: expect.any(Boolean),
        });
    });

    it('flags a miscast in the log test', async () => {
        const tested = ruleSystemOf(WFRP_RULES).magic?.tested;

        if (!tested) throw new Error('wfrp magic is not tested');

        const original = tested.castTest;

        tested.castTest = (ctx) => ({
            ...original(ctx),
            success: false,
            miscast: 'minor',
        });
        built.mockImplementation(() => {
            const p = withWfrpState(createMockParticipant(), {
                fortune: 2,
                fate: 2,
            });

            return {
                ...p,
                spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
            };
        });
        spellFindFirst.mockResolvedValue(
            row({
                level: 0,
                casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
            })
        );

        try {
            await castUtilityFor(gate({ ...WFRP_RULES }), { spellId: 's1' });
        } finally {
            tested.castTest = original;
        }

        expect(writeCharacterLog.mock.calls[0][1][0].data.test).toMatchObject({
            mishap: true,
        });
    });

    it('does not flag a mishap on a successful cast', async () => {
        const tested = ruleSystemOf(WFRP_RULES).magic?.tested;

        if (!tested) throw new Error('wfrp magic is not tested');

        const original = tested.castTest;

        tested.castTest = (ctx) => ({
            ...original(ctx),
            success: true,
            miscast: null,
        });
        built.mockImplementation(() => {
            const p = withWfrpState(createMockParticipant(), {
                fortune: 2,
                fate: 2,
            });

            return {
                ...p,
                spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
            };
        });
        spellFindFirst.mockResolvedValue(
            row({
                level: 0,
                casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
            })
        );

        try {
            await castUtilityFor(gate({ ...WFRP_RULES }), { spellId: 's1' });
        } finally {
            tested.castTest = original;
        }

        const { test } = writeCharacterLog.mock.calls[0][1][0].data;

        expect(test.success).toBe(true);
        expect(test).not.toHaveProperty('mishap');
    });

    describe('worldTravel', () => {
        const travelRow = (over: Record<string, unknown> = {}) =>
            row({
                executionMode: 'native',
                level: 0,
                spellEffects: [{ kind: 'worldTravel', companions: 1 }],
                ...over,
            });

        const travel = { markerId: 'm1' };

        const moved = { kind: 'crossing', travelled: ['c'] };

        beforeEach(() => {
            prepareSpellTravel.mockResolvedValue({ ids: ['c'] });
            commitSpellTravel.mockResolvedValue(moved);
        });

        it('a native travel spell is castable and commits after the log', async () => {
            spellFindFirst.mockResolvedValue(travelRow());

            await castUtilityFor(gate(), { spellId: 's1', travel });

            expect(writeCharacterLog.mock.calls[0][1][0].data.travel).toEqual({
                markerName: 'Keep',
                companions: 1,
            });
            expect(commitSpellTravel).toHaveBeenCalledWith(
                { ids: ['c'] },
                'u',
                tx
            );
            expect(announceSpellTravel).toHaveBeenCalledWith(
                { ids: ['c'] },
                moved
            );
        });

        it('a failed arrival rejects inside the cast transaction and writes nothing back', async () => {
            spellFindFirst.mockResolvedValue(travelRow({ level: 1 }));
            commitSpellTravel.mockRejectedValueOnce(new Error('boom'));

            await expect(
                castUtilityFor(gate(), { spellId: 's1', travel })
            ).rejects.toThrow('boom');

            expect(tx.character.update).toHaveBeenCalledTimes(1);
            expect(
                tx.character.update.mock.calls[0][0].data.resources.slotsSpent
            ).toEqual({ '1': 2 });
            expect(announceSpellTravel).not.toHaveBeenCalled();
        });

        it('locks the companions together with the caster', async () => {
            spellFindFirst.mockResolvedValue(travelRow());
            prepareSpellTravel.mockResolvedValue({ ids: ['c', 'a'] });

            await castUtilityFor(gate(), { spellId: 's1', travel });

            expect(lockCharacters).toHaveBeenCalledWith(tx, ['c', 'a']);
        });

        it('a failed cast test logs but does not travel', async () => {
            spellFindFirst.mockResolvedValue(
                travelRow({
                    casting: {
                        magic: { cn: 4, kind: 'arcane', overcast: null },
                    },
                })
            );
            built.mockImplementation(() => {
                const p = withWfrpState(createMockParticipant(), {
                    fortune: 2,
                    fate: 2,
                });

                return {
                    ...p,
                    spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
                };
            });
            vi.spyOn(Math, 'random').mockReturnValue(0.99);

            await castUtilityFor(gate({ ...WFRP_RULES }), {
                spellId: 's1',
                travel,
            });

            const data = writeCharacterLog.mock.calls[0][1][0].data;

            expect(data.test.success).toBe(false);
            expect(data).not.toHaveProperty('travel');
            expect(commitSpellTravel).not.toHaveBeenCalled();
        });

        it('a native spell without worldTravel stays rejected', async () => {
            spellFindFirst.mockResolvedValue(travelRow({ spellEffects: [] }));

            await expect(
                castUtilityFor(gate(), { spellId: 's1' })
            ).rejects.toMatchObject({
                status: 422,
                message: API_ERRORS.OOC_CAST_NOT_UTILITY,
            });
        });
    });

    describe('askDm', () => {
        const askRow = () =>
            row({ level: 0, spellEffects: [{ kind: 'askDm' }] });

        const askGate = async (actor = 'u') => {
            sessionUserId.mockResolvedValue(actor);

            const gate = await requireCharacterAccess('camp', 'c');

            if (gate instanceof NextResponse) throw new Error('refused');

            return gate;
        };

        it('writes a dm_request row with the question and notifies the DM', async () => {
            spellFindFirst.mockResolvedValue(askRow());

            await castUtilityFor(await askGate(), {
                spellId: 's1',
                question: 'Trap?',
            });

            const entry = writeCharacterLog.mock.calls[0][1][0];

            expect(entry).toMatchObject({
                kind: CharacterLogKind.DM_REQUEST,
                data: { spellId: 's1', question: 'Trap?' },
            });
            expect(notifyPlayers).toHaveBeenCalledWith(
                expect.objectContaining({
                    userIds: ['dm'],
                    items: [
                        expect.objectContaining({
                            type: 'dmRequest',
                            refId: entry.id,
                        }),
                    ],
                })
            );
        });

        it('does not notify when the DM casts', async () => {
            spellFindFirst.mockResolvedValue(askRow());

            await castUtilityFor(await askGate('dm'), { spellId: 's1' });

            expect(writeCharacterLog.mock.calls[0][1][0].kind).toBe(
                CharacterLogKind.DM_REQUEST
            );
            expect(notifyPlayers).not.toHaveBeenCalled();
        });

        it('a plain utility spell keeps spell_cast and does not notify', async () => {
            await castUtilityFor(gate(), { spellId: 's1', question: 'x' });

            expect(writeCharacterLog.mock.calls[0][1][0]).toMatchObject({
                kind: CharacterLogKind.SPELL_CAST,
            });
            expect(notifyPlayers).not.toHaveBeenCalled();
        });
    });

    describe('body targets', () => {
        const bodyRow = (over: Record<string, unknown> = {}) =>
            row({
                level: 0,
                targeting: { kind: 'ally', range: 5 },
                spellEffects: [{ kind: 'wfrpCorruption', delta: -1 }],
                ...over,
            });

        const allyLocks = () =>
            lockCharacters.mockResolvedValue(
                new Map([
                    ['c', { resources: {}, sheetEffects: [] }],
                    ['d', { resources: { wfrpPending: { corruption: 2 } } }],
                ])
            );

        it('resolves the ally, locks both rows and writes the ally patch only', async () => {
            spellFindFirst.mockResolvedValue(bodyRow());
            targetFindMany.mockResolvedValue([{ id: 'd', name: 'Ally' }]);
            allyLocks();

            const hook = vi.fn(
                (_arg: { targets?: unknown[]; mishap?: boolean }) => ({
                    d: { wfrpPending: { corruption: 1 } },
                })
            );

            utilityCast.mockReturnValue(hook);

            await castUtilityFor(gate(), {
                spellId: 's1',
                targetCharacterIds: ['d'],
            });

            expect(lockCharacters.mock.calls[0][1]).toEqual(['c', 'd']);
            expect(hook.mock.calls[0][0].targets).toEqual([
                expect.objectContaining({
                    resources: { wfrpPending: { corruption: 2 } },
                }),
            ]);
            expect(tx.character.update).toHaveBeenCalledTimes(1);
            expect(tx.character.update.mock.calls[0][0]).toMatchObject({
                where: { id: 'd' },
                data: { resources: { wfrpPending: { corruption: 1 } } },
            });
        });

        it('a spell without body effects resolves no targets', async () => {
            spellFindFirst.mockResolvedValue(
                bodyRow({ spellEffects: [{ kind: 'damage' }] })
            );

            await castUtilityFor(gate(), { spellId: 's1' });

            expect(targetFindMany).not.toHaveBeenCalled();
        });

        it('passes the mishap flag and still runs the hook on a failed test', async () => {
            const tested = ruleSystemOf(WFRP_RULES).magic?.tested;

            if (!tested) throw new Error('wfrp magic is not tested');

            const original = tested.castTest;

            tested.castTest = (ctx) => ({
                ...original(ctx),
                success: false,
                miscast: 'minor',
            });
            built.mockImplementation(() => {
                const p = withWfrpState(createMockParticipant(), {
                    fortune: 2,
                    fate: 2,
                });

                return {
                    ...p,
                    spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
                };
            });
            spellFindFirst.mockResolvedValue(
                bodyRow({
                    casting: {
                        magic: { cn: 4, kind: 'miracle', overcast: null },
                    },
                })
            );

            const hook = vi.fn(
                (_arg: { targets?: unknown[]; mishap?: boolean }) => ({
                    c: { wfrpPending: { corruption: 4 } },
                })
            );

            utilityCast.mockReturnValue(hook);

            try {
                const res = await castUtilityFor(gate({ ...WFRP_RULES }), {
                    spellId: 's1',
                });

                expect(res.resources.wfrpPending).toEqual({ corruption: 4 });
            } finally {
                tested.castTest = original;
            }

            expect(hook.mock.calls[0][0].mishap).toBe(true);
        });

        it('a failed cast without a mishap does not run the hook', async () => {
            const tested = ruleSystemOf(WFRP_RULES).magic?.tested;

            if (!tested) throw new Error('wfrp magic is not tested');

            const original = tested.castTest;

            tested.castTest = (ctx) => ({
                ...original(ctx),
                success: false,
                miscast: null,
            });
            built.mockImplementation(() => {
                const p = withWfrpState(createMockParticipant(), {
                    fortune: 2,
                    fate: 2,
                });

                return {
                    ...p,
                    spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
                };
            });
            spellFindFirst.mockResolvedValue(
                bodyRow({
                    casting: {
                        magic: { cn: 4, kind: 'miracle', overcast: null },
                    },
                })
            );

            const hook = vi.fn(() => undefined);

            utilityCast.mockReturnValue(hook);

            try {
                await castUtilityFor(gate({ ...WFRP_RULES }), {
                    spellId: 's1',
                });
            } finally {
                tested.castTest = original;
            }

            expect(hook).not.toHaveBeenCalled();
        });
    });

    describe('sheetEffect', () => {
        const sheetRow = (over: Record<string, unknown> = {}) =>
            row({
                level: 0,
                targeting: { kind: 'self' },
                spellEffects: [
                    {
                        kind: 'sheetEffect',
                        duration: { amount: 1, unit: 'hour' },
                    },
                ],
                ...over,
            });

        const sheetWrites = () =>
            tx.character.update.mock.calls
                .map((c) => c[0])
                .filter((c) => c.data.sheetEffects);

        it('writes an entry on the caster and logs minutes and targets', async () => {
            spellFindFirst.mockResolvedValue(sheetRow());

            await castUtilityFor(gate(), { spellId: 's1' });

            const [w] = sheetWrites();

            expect(w.where).toEqual({ id: 'c' });
            expect(w.data.sheetEffects).toHaveLength(1);
            expect(w.data.sheetEffects[0]).toMatchObject({
                spellId: 's1',
                casterId: 'c',
                expiresAt: 160,
            });
            expect(writeCharacterLog.mock.calls[0][1][0].data).toMatchObject({
                sheetMinutes: 60,
                targets: ['Hero'],
            });
        });

        it('a formula duration is evaluated from the caster', async () => {
            built.mockImplementation(() => {
                const c = caster();

                return { ...c, abilities: { ...c.abilities, level: 3 } };
            });
            spellFindFirst.mockResolvedValue(
                sheetRow({
                    spellEffects: [
                        {
                            kind: 'sheetEffect',
                            duration: {
                                amount: { formula: 'hero_level' },
                                unit: 'hour',
                            },
                        },
                    ],
                })
            );

            await castUtilityFor(gate(), { spellId: 's1' });

            expect(sheetWrites()[0].data.sheetEffects[0].expiresAt).toBe(280);
            expect(
                writeCharacterLog.mock.calls[0][1][0].data.sheetMinutes
            ).toBe(180);
        });

        it('a rest is logged on every rested hero, not on a caster who only cast', async () => {
            spellFindFirst.mockResolvedValue(
                sheetRow({
                    targeting: { kind: 'area', side: 'ally', maxTargets: 2 },
                    spellEffects: [
                        {
                            kind: 'sheetEffect',
                            duration: { amount: 1, unit: 'hour' },
                            restBenefit: 'short',
                        },
                    ],
                })
            );
            targetFindMany.mockResolvedValue([{ id: 'd', name: 'Ally' }]);
            lockCharacters.mockResolvedValue(
                new Map([
                    ['c', { resources: {}, sheetEffects: [] }],
                    ['d', { resources: {}, sheetEffects: [] }],
                ])
            );

            await castUtilityFor(gate(), {
                spellId: 's1',
                targetCharacterIds: ['d'],
            });

            const rests = writeCharacterLog.mock.calls[0][1].filter(
                (e: { kind: string }) => e.kind === CharacterLogKind.SHORT_REST
            );

            expect(rests).toEqual([
                expect.objectContaining({
                    characterId: 'd',
                    data: { spell: 'Light' },
                }),
            ]);
        });

        it('writes onto every chosen target', async () => {
            spellFindFirst.mockResolvedValue(
                sheetRow({
                    targeting: { kind: 'area', side: 'ally', maxTargets: 2 },
                })
            );
            targetFindMany.mockResolvedValue([
                { id: 'c', name: 'Hero' },
                { id: 'd', name: 'Ally' },
            ]);
            lockCharacters.mockResolvedValue(
                new Map([
                    ['c', { resources: {}, sheetEffects: [] }],
                    ['d', { resources: {}, sheetEffects: [] }],
                ])
            );

            await castUtilityFor(gate(), {
                spellId: 's1',
                targetCharacterIds: ['c', 'd'],
            });

            expect(sheetWrites().map((w) => w.where.id)).toEqual(['c', 'd']);
        });

        it('422 for a target outside the campaign or above the limit', async () => {
            spellFindFirst.mockResolvedValue(sheetRow());
            targetFindMany.mockResolvedValue([]);

            await expect(
                castUtilityFor(gate(), {
                    spellId: 's1',
                    targetCharacterIds: ['x'],
                })
            ).rejects.toMatchObject({
                status: 422,
                message: API_ERRORS.OOC_CAST_BAD_TARGETS,
            });
            await expect(
                castUtilityFor(gate(), {
                    spellId: 's1',
                    targetCharacterIds: ['c', 'd'],
                })
            ).rejects.toMatchObject({ status: 422 });
        });

        it('checks every target against active battles', async () => {
            spellFindFirst.mockResolvedValue(
                sheetRow({
                    targeting: { kind: 'area', side: 'ally', maxTargets: 2 },
                })
            );
            targetFindMany.mockResolvedValue([
                { id: 'c', name: 'Hero' },
                { id: 'd', name: 'Ally' },
            ]);

            await castUtilityFor(gate(), {
                spellId: 's1',
                targetCharacterIds: ['c', 'd'],
            });

            expect(assertNotInActiveBattle).toHaveBeenCalledWith(
                'camp',
                ['c', 'd'],
                undefined,
                expect.anything()
            );
        });

        it('a concentration cast strips the caster older concentration records', async () => {
            spellFindFirst.mockResolvedValue(sheetRow({ concentration: true }));
            concentratingFindMany.mockResolvedValue([{ id: 'd' }]);
            lockCharacters.mockResolvedValue(
                new Map([
                    ['c', { resources: {}, sheetEffects: [] }],
                    [
                        'd',
                        {
                            resources: {},
                            sheetEffects: [
                                {
                                    id: 'old',
                                    spellId: 'other',
                                    name: 'Old',
                                    casterId: 'c',
                                    casterName: 'Hero',
                                    expiresAt: 500,
                                    concentration: true,
                                },
                            ],
                        },
                    ],
                ])
            );

            await castUtilityFor(gate(), { spellId: 's1' });

            const writes = sheetWrites();

            expect(
                writes.find((w) => w.where.id === 'd').data.sheetEffects
            ).toEqual([]);
            expect(
                writes.find((w) => w.where.id === 'c').data.sheetEffects[0]
                    .concentration
            ).toBe(true);
        });

        it('a failed cast test writes no entry', async () => {
            built.mockImplementation(() => {
                const p = withWfrpState(createMockParticipant(), {
                    fortune: 0,
                    fate: 0,
                });

                return {
                    ...p,
                    spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
                };
            });
            spellFindFirst.mockResolvedValue(
                sheetRow({
                    casting: {
                        magic: { cn: 20, kind: 'arcane', overcast: null },
                    },
                })
            );

            const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);

            await castUtilityFor(gate({ ...WFRP_RULES }), { spellId: 's1' });

            random.mockRestore();

            expect(sheetWrites()).toHaveLength(0);
        });

        it('a failed cast test creates no dm request and no notification', async () => {
            built.mockImplementation(() => {
                const p = withWfrpState(createMockParticipant(), {
                    fortune: 0,
                    fate: 0,
                });

                return {
                    ...p,
                    spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
                };
            });
            spellFindFirst.mockResolvedValue(
                sheetRow({
                    spellEffects: [{ kind: 'askDm' }],
                    casting: {
                        magic: { cn: 20, kind: 'arcane', overcast: null },
                    },
                })
            );

            const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);

            await castUtilityFor(gate({ ...WFRP_RULES }), { spellId: 's1' });

            random.mockRestore();

            expect(writeCharacterLog.mock.calls[0][1][0].kind).toBe(
                CharacterLogKind.SPELL_CAST
            );
            expect(notifyPlayers).not.toHaveBeenCalled();
        });

        it('a self-targeted sheet spell rejects a foreign target with 422', async () => {
            spellFindFirst.mockResolvedValue(sheetRow());

            await expect(
                castUtilityFor(gate(), {
                    spellId: 's1',
                    targetCharacterIds: ['other'],
                })
            ).rejects.toMatchObject({
                status: 422,
                message: API_ERRORS.OOC_CAST_BAD_TARGETS,
            });
            expect(targetFindMany).not.toHaveBeenCalled();
        });

        it('a non-sheet utility spell is unchanged', async () => {
            await castUtilityFor(gate(), { spellId: 's1' });

            expect(sheetWrites()).toHaveLength(0);
            expect(targetFindMany).not.toHaveBeenCalled();
            expect(
                writeCharacterLog.mock.calls[0][1][0].data
            ).not.toHaveProperty('targets');
        });
    });
    describe('restBenefit', () => {
        const restRow = (over: Record<string, unknown> = {}) =>
            row({
                level: 0,
                targeting: { kind: 'area', side: 'ally', maxTargets: 2 },
                spellEffects: [
                    {
                        kind: 'sheetEffect',
                        duration: { amount: 1, unit: 'day' },
                        restBenefit: 'short',
                        heal: '2d1',
                    },
                ],
                ...over,
            });

        const tired = {
            hp: 5,
            charges: { surge: { used: 1, rest: 'short' } },
            hitDiceSpent: { d8: 1 },
        };

        const writes = () =>
            Object.fromEntries(
                tx.character.update.mock.calls
                    .map((c) => c[0])
                    .filter((c) => c.data.resources)
                    .map((c) => [c.where.id, c.data.resources])
            );

        it('recharges short-rest resources and heals every target without Hit Dice', async () => {
            spellFindFirst.mockResolvedValue(restRow());
            targetFindMany.mockResolvedValue([
                { id: 'c', name: 'Hero' },
                { id: 'd', name: 'Ally' },
            ]);
            lockCharacters.mockResolvedValue(
                new Map([
                    ['c', { resources: tired, sheetEffects: [] }],
                    ['d', { resources: tired, sheetEffects: [] }],
                ])
            );

            await castUtilityFor(gate(), {
                spellId: 's1',
                targetCharacterIds: ['c', 'd'],
            });

            for (const id of ['c', 'd']) {
                expect(writes()[id]).toEqual({
                    hp: 7,
                    hitDiceSpent: { d8: 1 },
                });
            }
        });

        it('refuses a target that still carries the spell entry and writes nothing', async () => {
            spellFindFirst.mockResolvedValue(restRow());
            lockCharacters.mockResolvedValue(
                new Map([
                    [
                        'c',
                        {
                            resources: tired,
                            sheetEffects: [
                                {
                                    id: 'e',
                                    spellId: 's1',
                                    name: 'Prayer',
                                    casterId: 'x',
                                    casterName: 'X',
                                    expiresAt: 500,
                                },
                            ],
                        },
                    ],
                ])
            );

            await expect(
                castUtilityFor(gate(), { spellId: 's1' })
            ).rejects.toMatchObject({
                status: 409,
                message: API_ERRORS.OOC_CAST_ALREADY_AFFECTED,
            });
            expect(tx.character.update).not.toHaveBeenCalled();
        });

        it('a sheet effect without restBenefit leaves resources alone', async () => {
            spellFindFirst.mockResolvedValue(
                restRow({
                    spellEffects: [
                        {
                            kind: 'sheetEffect',
                            duration: { amount: 1, unit: 'day' },
                        },
                    ],
                })
            );
            lockCharacters.mockResolvedValue(
                new Map([['c', { resources: tired, sheetEffects: [] }]])
            );

            await castUtilityFor(gate(), { spellId: 's1' });

            expect(writes()).toEqual({});
        });
    });
});
