import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { slotLevelsFor } from '@/lib/utils/battle/counter/eligibility';
import { defaultSource, slotOptions } from '@/lib/utils/battle/flows';
import { rollSuppression } from '@/lib/utils/battle/spell/cast/hit/suppression-roll';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { copyKey, MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { canCastAnySpell } from '@/lib/utils/battle/view';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { DEFAULT_PRICES } from '@/lib/utils/rules/magic-layers/defaults';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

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

const pool = (max: number) => ({ label: '', max, rest: 'long' as const });

function hero(
    layer: Partial<CastLayer>,
    {
        mana,
        hp = 20,
        copies,
    }: { mana?: number; hp?: number; copies?: number } = {}
): BattleParticipant {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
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
                ...layer,
            },
        },
        battleData: {
            ...base.battleData,
            pools: {
                ...(mana !== undefined && { [MANA_KEY]: pool(mana) }),
                ...(copies !== undefined && {
                    [copyKey(1, 's1')]: pool(copies),
                }),
            },
        },
    };
}

const price = DEFAULT_PRICES[0] ?? 0;

const heroOf = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'hero') as BattleParticipant;

const spent = (p: BattleParticipant, key: string = MANA_KEY) =>
    p.battleData.abilityUsage?.[key]?.battle ?? 0;

function run(
    caster: BattleParticipant,
    spell: Spell = row(),
    body: Record<string, unknown> = {},
    opts: { round?: number; replay?: { counteredBy: string } } = {}
) {
    const ctx = context({ participants: [caster, goblin], rng: () => 0.5 });

    ctx.scene.round = opts.round ?? 1;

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
        opts.replay
    );
}

const logOf = (out: Awaited<ReturnType<typeof run>>) =>
    JSON.stringify(out.events);

describe('a cast paid by a campaign payment', () => {
    it('takes the price from mana once and logs it', async () => {
        const out = await run(hero({}, { mana: 10 }));

        expect(spent(heroOf(out.participants))).toBe(price);
        expect(logOf(out)).toContain('battleLog.magic.paidMana');
    });

    it('spends a copy of that spell only', async () => {
        const out = await run(hero({ pay: 'copies' }, { copies: 2 }));

        expect(spent(heroOf(out.participants), copyKey(1, 's1'))).toBe(1);
        expect(logOf(out)).toContain('battleLog.magic.paidCopy');
    });

    it('refuses with what is needed and what there is', async () => {
        await expect(run(hero({}, { mana: 0 }))).rejects.toMatchObject({
            message: API_ERRORS.CAST_NOT_ENOUGH,
            params: {
                unit: { message: 'abilityText.derived.castUnit.mana' },
                need: price,
                have: 0,
            },
        });
    });

    it('takes nothing from a cancelled cast', async () => {
        const out = await run(
            hero({}, { mana: 10 }),
            row(),
            {},
            {
                replay: { counteredBy: 'Mage' },
            }
        );

        expect(spent(heroOf(out.participants))).toBe(0);
    });

    it('shows a heal paid with health without the price', async () => {
        const out = await run(
            hero({ pay: 'health' }, { hp: 20 }),
            row({
                targeting: { kind: 'self' },
                spellEffects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
            }),
            { targetIds: ['hero'] }
        );

        const cost = DEFAULT_PRICES[0] ?? 0;

        const healed =
            heroOf(out.participants).combatStats.currentHp + cost - 20;

        expect(healed).toBeGreaterThan(0);
        expect(logOf(out)).toContain(`"healed":${healed}`);
        expect(logOf(out)).not.toContain('captionDamage');
        expect(out.events?.[0]).toMatchObject({
            hpChanges: [{ oldHp: 20 - cost, change: -healed }],
        });
    });

    it('charges a long cast only when it lands', async () => {
        const long = row({ cost: 'long', casting: { rounds: 2 } });

        const begun = await run(hero({}, { mana: 10 }), long);

        const pending = heroOf(begun.participants);

        expect(spent(pending)).toBe(0);

        const done = await run(
            { ...pending, actionFlags: hero({}).actionFlags },
            long,
            {},
            { round: 2 }
        );

        expect(spent(heroOf(done.participants))).toBe(price);

        await expect(
            run(
                {
                    ...pending,
                    actionFlags: hero({}).actionFlags,
                    battleData: {
                        ...pending.battleData,
                        pools: { [MANA_KEY]: pool(0) },
                    },
                },
                long,
                {},
                { round: 2 }
            )
        ).rejects.toMatchObject({ message: API_ERRORS.CAST_NOT_ENOUGH });
    });
});

describe('readers of a campaign payment', () => {
    const spell = { id: 's1', level: 1 };

    it('tells whether anything can pay', () => {
        expect(
            canCastAnySpell(hero({}, { mana: 0 }), [spell], DEFAULT_RULES)
        ).toBe(false);
        expect(
            canCastAnySpell(hero({}, { mana: 10 }), [spell], DEFAULT_RULES)
        ).toBe(true);
        expect(
            canCastAnySpell(
                hero({ shortfall: 'health' }, { mana: 0 }),
                [spell],
                DEFAULT_RULES
            )
        ).toBe(true);
    });

    it('never picks health beside the main payment by itself', () => {
        const caster = hero({ shortfall: 'health' }, { mana: 0 });

        const slots = slotOptions(caster, 1, DEFAULT_RULES, 's1');

        expect(slots.map((s) => s.key)).toEqual(['hp:1']);
        expect(
            defaultSource(caster, [], { slots, spellLevel: 1 }).slot
        ).toBeUndefined();
    });

    it('offers a counter no health unless health is the payment', () => {
        const counter = { id: 'cs', level: 3 };

        expect(
            slotLevelsFor(
                hero({ shortfall: 'health' }, { mana: 0 }),
                counter,
                DEFAULT_RULES
            )
        ).toEqual([]);
        expect(
            slotLevelsFor(hero({}, { mana: 20 }), counter, DEFAULT_RULES)
        ).toEqual([3]);
        expect(
            slotLevelsFor(hero({ pay: 'health' }), counter, DEFAULT_RULES)
        ).toEqual([3]);
    });

    it('burns a second price under suppression, or weakens', () => {
        const marked = (caster: BattleParticipant): BattleParticipant => ({
            ...caster,
            battleData: {
                ...caster.battleData,
                activeEffects: [
                    makeEffect('mark', {
                        zone: { ownerId: 'orc', key: 'k' },
                        abilityEffects: [],
                        effects: [
                            {
                                type: 'magicSuppression',
                                value: 30,
                                isPercentage: true,
                                damageType: 'chaos',
                            },
                        ],
                    }),
                ],
            },
        });

        const fired = (layer: Partial<CastLayer>, mana: number) => {
            const caster = marked(hero(layer, { mana }));

            return rollSuppression({
                caster,
                participants: [caster, participant('orc')],
                groupId: 'chaos',
                cost: {
                    resource: castResourceOf(DEFAULT_RULES, caster, null),
                    choice: castChoice(DEFAULT_RULES, spell),
                },
                rng: () => 0.9,
            })?.fired;
        };

        expect(fired({}, price * 2)).toBe('slot');
        expect(fired({}, price)).toBe('weaker');
        expect(fired({ pay: 'health' }, 0)).toBe('weaker');
        expect(fired({ pay: 'none' }, 0)).toBe('weaker');
    });
});
