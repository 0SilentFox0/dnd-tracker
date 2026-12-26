import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const saveRoll = vi.hoisted(() => ({ total: 10, success: false }));

vi.mock('@/lib/utils/battle/saves/access', () => ({
    savesOf: () => ({ roll: () => ({ ...saveRoll }) }),
}));

vi.mock('@/lib/utils/rules/systems', async (orig) => {
    const actual = await orig<typeof import('@/lib/utils/rules/systems')>();

    return {
        ...actual,
        ruleSystemOf: (r: never) => {
            const sys = actual.ruleSystemOf(r);

            return {
                ...sys,
                magic: {
                    ...sys.magic,
                    targetHasTag: (p: BattleParticipant, t: string) =>
                        p.basicInfo.name === t,
                },
            };
        },
    };
});

vi.resetModules();

await import('@/lib/utils/rules/systems/registry');

const { fireTrigger } = await import('@/lib/utils/battle/spell/zones/fire');

const ctx = { round: 1, rng: () => 0.5, rules: DEFAULT_RULES };

const src = (dc?: number) => ({
    casterId: 'mage',
    spellId: 's',
    spellName: 'Zone',
    side: 'all' as const,
    hitKey: 'k',
    ...(dc !== undefined && { dc }),
});

const hp = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)!.combatStats.currentHp;

const damage = {
    kind: 'dealDamage' as const,
    amount: 5,
    damageType: 'fire' as const,
    target: 'eventTarget' as const,
};

const fire = (
    trigger: ZoneTrigger,
    ps: BattleParticipant[],
    kind: 'onTurnStart' | 'onEnter' = 'onTurnStart',
    dc?: number
) => fireTrigger(ps, src(dc), trigger, kind, 'victim', ctx);

const world = (victim: Partial<{ name: string }> = {}) => {
    const v = makeParticipant({
        id: 'victim',
        side: ParticipantSide.ENEMY,
        hp: 50,
        maxHp: 50,
    });

    return [
        makeParticipant({ id: 'mage' }),
        { ...v, basicInfo: { ...v.basicInfo, ...victim } },
    ];
};

beforeEach(() => {
    saveRoll.total = 10;
    saveRoll.success = false;
});

describe('when inside zone triggers', () => {
    const undeadOnly: ZoneTrigger = {
        effects: [
            {
                kind: 'when',
                if: { type: 'targetHasTag', who: 'eventTarget', tags: ['undead'] },
                then: [damage],
            },
        ],
    };

    it('damages a tagged target only', () => {
        const hit = fire(undeadOnly, world({ name: 'undead' }));

        const miss = fire(undeadOnly, world({ name: 'human' }));

        expect(hp(hit.participants, 'victim')).toBe(45);
        expect(hp(miss.participants, 'victim')).toBe(50);
    });

    const failBy5: ZoneTrigger = {
        save: { ability: 'dexterity' },
        effects: [
            {
                kind: 'when',
                if: { type: 'saveResult', result: 'fail', byAtLeast: 5 },
                then: [damage],
            },
        ],
    };

    it('runs the branch on a fail by 5, not by 2', () => {
        saveRoll.total = 10;

        const big = fire(failBy5, world(), 'onEnter', 15);

        saveRoll.total = 13;

        const small = fire(failBy5, world(), 'onEnter', 15);

        expect(hp(big.participants, 'victim')).toBe(45);
        expect(hp(small.participants, 'victim')).toBe(50);
    });

    it('does nothing after a success (early exit stays)', () => {
        saveRoll.total = 20;
        saveRoll.success = true;

        const r = fire(failBy5, world(), 'onEnter', 15);

        expect(hp(r.participants, 'victim')).toBe(50);
        expect(r.failed).toBe(false);
    });

    it('checks target size', () => {
        const big: ZoneTrigger = {
            effects: [
                {
                    kind: 'when',
                    if: { type: 'targetSize', who: 'eventTarget', min: 'large' },
                    then: [damage],
                },
            ],
        };

        const ps = world();

        const large = ps.map((p) =>
            p.basicInfo.id === 'victim'
                ? { ...p, abilities: { ...p.abilities, size: 'large' as const } }
                : p
        );

        expect(hp(fire(big, large).participants, 'victim')).toBe(45);
        expect(hp(fire(big, ps).participants, 'victim')).toBe(50);
    });

    it('zone without when behaves as before', () => {
        const r = fire({ effects: [damage] }, world());

        expect(hp(r.participants, 'victim')).toBe(45);
        expect(r.failed).toBe(true);
    });
});

describe('side split in zone triggers', () => {
    const split: ZoneTrigger = {
        effects: [
            {
                kind: 'when',
                if: { type: 'actorIsEnemy' },
                then: [damage],
                else: [{ kind: 'heal', amount: 7, target: 'eventTarget' }],
            },
        ],
    };

    it('hurts an enemy of the caster and heals an ally', () => {
        const foe = fire(split, world());

        expect(hp(foe.participants, 'victim')).toBe(45);

        const ally = makeParticipant({ id: 'victim', hp: 20, maxHp: 50 });

        const healed = fire(split, [makeParticipant({ id: 'mage' }), ally]);

        expect(hp(healed.participants, 'victim')).toBe(27);
    });
});
