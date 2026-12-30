import type { Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { DEFAULT_PRICES } from '@/lib/utils/rules/magic-layers/defaults';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { BattleParticipant } from '@/types/battle';

type Roll = NonNullable<MagicLayersRules['roll']>;

const price = DEFAULT_PRICES[0] ?? 0;

const roll = (over: Partial<Roll> = {}): Roll => ({
    bonus: 2,
    atLeast: 13,
    perLevel: 1,
    fromLevel: 1,
    rolls: 'player',
    onFail: { cost: 'full', effects: [] },
    ...over,
});

const row = (over: Record<string, unknown> = {}) =>
    ({
        id: 's1',
        campaignId: 'c1',
        name: 'Bolt',
        level: 1,
        groupId: null,
        icon: null,
        dice: 1,
        dieSides: 6,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

function hero({ hp = 20 } = {}): BattleParticipant {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        basicInfo: { ...base.basicInfo, sourceType: 'character' },
        combatStats: { ...base.combatStats, currentHp: hp, maxHp: 40 },
        spellcasting: {
            spellSlots: {},
            knownSpells: ['s1'],
            layer: {
                pay: 'mana',
                prices: [...DEFAULT_PRICES],
                healthPrices: [...DEFAULT_PRICES],
                shortfall: 'refuse',
                top: 9,
                raise: false,
            },
        },
        battleData: {
            ...base.battleData,
            pools: { [MANA_KEY]: { label: '', max: 10, rest: 'long' } },
        },
    };
}

const heroOf = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'hero') as BattleParticipant;

const holds = (p: BattleParticipant) =>
    p.battleData.activeEffects.some((e) => !!e.concentration);

const gobHp = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'gob')!.combatStats.currentHp;

const spent = (p: BattleParticipant) =>
    p.battleData.abilityUsage?.[MANA_KEY]?.battle ?? 0;

function run(
    rule: Roll | null,
    body: Record<string, unknown> = {},
    {
        caster = hero(),
        spell = row(),
        rng = () => 0.5,
        replay,
    }: {
        caster?: BattleParticipant;
        spell?: Spell;
        rng?: () => number;
        replay?: { counteredBy: string };
    } = {}
) {
    const ctx = context({ participants: [caster, goblin], rng });

    ctx.meta.rules = {
        ...DEFAULT_RULES,
        concentration: { enabled: true, dcCap: null },
        magicLayers: { ...DEFAULT_RULES.magicLayers, roll: rule },
    };

    return serverSpellMutation({
        loadSpell: async () => spell,
        loadPool: async () => ({ units: [], races: [] }),
    })(
        ctx,
        {
            casterId: 'hero',
            spellId: 's1',
            targetIds: ['gob'],
            diceRolls: [4],
            ...body,
        } as never,
        undefined,
        replay
    );
}

const logOf = (out: Awaited<ReturnType<typeof run>>) =>
    JSON.stringify(out.events);

const before = goblin.combatStats.currentHp;

describe('the campaign roll for a spell', () => {
    it('passes on exactly the target', async () => {
        const out = await run(roll(), { castRoll: 12 });

        expect(gobHp(out.participants)).toBeLessThan(before);
        expect(logOf(out)).toContain('battleLog.magic.rollPassed');
    });

    it('fails below it: no effects, the price paid once', async () => {
        const out = await run(roll(), { castRoll: 11 });

        expect(gobHp(out.participants)).toBe(before);
        expect(spent(heroOf(out.participants))).toBe(price);
        expect(logOf(out)).toContain('battleLog.magic.rollFailed');
        expect(logOf(out)).toContain('battleLog.magic.failCost');
        expect(heroOf(out.participants).actionFlags.hasUsedAction).toBe(true);
    });

    it('asks nothing below the first level of the roll', async () => {
        const out = await run(roll({ fromLevel: 2 }));

        expect(gobHp(out.participants)).toBeLessThan(before);
        expect(logOf(out)).not.toContain('battleLog.magic.roll');
    });

    it.each([
        ['half', Math.ceil(price / 2)],
        ['none', 0],
    ] as const)('charges %s of the price on a failure', async (cost, paid) => {
        const out = await run(roll({ onFail: { cost, effects: [] } }), {
            castRoll: 1,
        });

        expect(spent(heroOf(out.participants))).toBe(paid);
    });

    it('refuses a player cast without the die', async () => {
        await expect(run(roll())).rejects.toMatchObject({
            message: API_ERRORS.CAST_ROLL_REQUIRED,
        });
    });

    it('rolls itself when set to, whatever was entered, and repeats with the dice', async () => {
        const low = await run(
            roll({ rolls: 'auto' }),
            { castRoll: 20 },
            { rng: () => 0 }
        );

        expect(logOf(low)).toContain('battleLog.magic.rollFailed');

        const again = await run(roll({ rolls: 'auto' }), {}, { rng: () => 0 });

        expect(logOf(again)).toContain('"total":3');
        expect(logOf(low)).toContain('"total":3');
    });

    it('lets the consequences fell the caster', async () => {
        const out = await run(
            roll({
                onFail: {
                    cost: 'full',
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: 100,
                            damageType: 'force',
                        },
                    ],
                },
            }),
            { castRoll: 1 }
        );

        expect(heroOf(out.participants).combatStats.currentHp).toBe(0);
        expect(gobHp(out.participants)).toBe(before);
    });

    it('starts no concentration and fires no spellCast', async () => {
        const caster = hero();

        const watched: BattleParticipant = {
            ...caster,
            battleData: {
                ...caster.battleData,
                resolvedAbilities: [
                    {
                        key: 'k',
                        name: 'Echo',
                        trigger: {
                            event: 'spellCast',
                            phase: 'after',
                            role: 'caster',
                        },
                        effects: [{ kind: 'tempHp', amount: 5 }],
                        source: { type: 'skill', id: 'k', name: 'Echo' },
                    } as never,
                ],
            },
        };

        const lasting = row({ concentration: true });

        const cast = async (castRoll: number) =>
            heroOf(
                (
                    await run(
                        roll(),
                        { castRoll },
                        { caster: watched, spell: lasting }
                    )
                ).participants
            );

        const failed = await cast(1);

        const passed = await cast(20);

        expect(holds(passed)).toBe(true);
        expect(passed.combatStats.tempHp).toBe(5);
        expect(holds(failed)).toBe(false);
        expect(failed.combatStats.tempHp).toBe(caster.combatStats.tempHp);
    });

    it('asks no roll of a cancelled cast', async () => {
        const out = await run(
            roll(),
            { castRoll: 1 },
            { replay: { counteredBy: 'Mage' } }
        );

        expect(spent(heroOf(out.participants))).toBe(0);
        expect(logOf(out)).not.toContain('battleLog.magic.roll');
    });

    it('leaves a creature alone', async () => {
        const out = await run(
            roll(),
            {},
            {
                caster: {
                    ...hero(),
                    basicInfo: { ...hero().basicInfo, sourceType: 'unit' },
                    spellcasting: {
                        spellSlots: { universal: { max: 3, current: 3 } },
                        knownSpells: ['s1'],
                    },
                },
            }
        );

        expect(gobHp(out.participants)).toBeLessThan(before);
    });

    it('takes no extra die when the rules ask no roll', async () => {
        const rng = vi.fn(() => 0.5);

        await run(null, {}, { rng });

        const without = rng.mock.calls.length;

        rng.mockClear();

        await run(roll({ rolls: 'auto' }), {}, { rng });

        expect(rng.mock.calls.length).toBe(without + 1);
    });
});
