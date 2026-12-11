import { describe, expect, it } from 'vitest';

import { context, participant } from './fixtures';

import { RACES } from '@/data/library/races';
import { ParticipantSide } from '@/lib/constants/battle';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import type { BattleParticipant } from '@/types/battle';

const expert = RACES.find((r) => r.key === 'dark-elves')?.levels[2];

const [sacrifice, offering] = (expert?.abilities ?? []).map((a) =>
    resolved(a, { id: 'racial-dark-elves-expert' })
);

const heroOf = (hp = 100): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        combatStats: { ...base.combatStats, maxHp: 100, currentHp: hp },
        battleData: {
            ...base.battleData,
            resolvedAbilities: [sacrifice, offering],
        },
    };
};

const mate = (over: Partial<BattleParticipant['combatStats']> = {}) => {
    const p = participant('mate', { controlledBy: 'user-2' });

    return { ...p, combatStats: { ...p.combatStats, ...over } };
};

const foe = participant('foe', {
    side: ParticipantSide.ENEMY,
    controlledBy: 'dm',
});

const use = (
    ps: BattleParticipant[],
    ability: typeof offering,
    targetIds: string[] = []
) =>
    bonusActionMutation(context({ participants: ps }), {
        participantId: 'hero',
        abilityKey: ability.key,
        targetParticipantIds: targetIds,
    });

const byId = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

describe('blood offering (ally-targeting ability)', () => {
    it('is an ally-side ability that kills the chosen ally at once and buffs the hero', async () => {
        expect(offering.targetSide).toBe('ally');

        const out = await use([heroOf(), mate(), foe], offering, ['mate']);

        expect(isActive(byId(out.participants, 'mate'))).toBe(false);
        expect(byId(out.participants, 'mate').combatStats.currentHp).toBe(0);
        expect(byId(out.participants, 'hero').combatStats.currentHp).toBe(100);
        expect(
            byId(out.participants, 'hero').battleData.activeEffects
        ).toHaveLength(1);
        expect(
            byId(out.participants, 'hero').actionFlags.hasUsedBonusAction
        ).toBe(true);
    });

    it('temp HP does not save the victim', async () => {
        const out = await use(
            [heroOf(), mate({ tempHp: 50, currentHp: 1 }), foe],
            offering,
            ['mate']
        );

        expect(isActive(byId(out.participants, 'mate'))).toBe(false);
    });

    it.each([
        ['an enemy', ['foe']],
        ['the hero itself', ['hero']],
        ['nobody', []],
    ])('rejects %s as the target', async (_n, ids) => {
        await expect(
            use([heroOf(), mate(), foe], offering, ids)
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it('rejects an ally that is already down', async () => {
        await expect(
            use(
                [
                    heroOf(),
                    mate({ currentHp: 0, status: 'dead' } as never),
                    foe,
                ],
                offering,
                ['mate']
            )
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });
});

describe('use-time self HP gate', () => {
    it('Blood Sacrifice below 11% HP is rejected and spends nothing', async () => {
        await expect(use([heroOf(10), foe], sacrifice)).rejects.toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
    });

    it('Blood Sacrifice at 11% HP still works', async () => {
        const out = await use([heroOf(11), foe], sacrifice);

        expect(byId(out.participants, 'hero').combatStats.currentHp).toBe(1);
        expect(
            byId(out.participants, 'hero').actionFlags.hasUsedBonusAction
        ).toBe(true);
    });

    it('only the self-HP part of a mixed condition is judged at use time', async () => {
        const mixed = resolved({
            id: 'mixed',
            trigger: { event: 'bonusAction' },
            condition: {
                type: 'all',
                conditions: [
                    { type: 'hpAbove', who: 'self', percent: 50 },
                    { type: 'inLight', who: 'self', level: 'bright' },
                ],
            },
            effects: [{ kind: 'dealDamage', amount: 1, target: 'self' }],
        } as never);

        const withMixed = (hp: number) => ({
            ...heroOf(hp),
            battleData: {
                ...heroOf(hp).battleData,
                resolvedAbilities: [mixed],
            },
        });

        const run = (hp: number) =>
            bonusActionMutation(
                context({ participants: [withMixed(hp), foe] }),
                {
                    participantId: 'hero',
                    abilityKey: mixed.key,
                    targetParticipantIds: [],
                }
            );

        await expect(run(80)).resolves.toBeDefined();
        await expect(run(40)).rejects.toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
    });
});
