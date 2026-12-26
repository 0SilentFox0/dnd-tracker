import { describe, expect, it, vi } from 'vitest';

import { creature, entry, withData, world } from './world';

import '@/lib/server/systems/registry';
import { AttackType } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema';
import { SWORD } from '@/lib/utils/battle/attack/__tests__/helpers';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import type { BattleParticipant } from '@/types/battle';
import type { PendingStrike } from '@/types/battle/checks';

vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: vi.fn(async () => 'uk'),
}));

const armed = (p: BattleParticipant) => withData(p, { attacks: [SWORD] });

const ability = resolved({
    trigger: { event: 'hit', role: 'target' },
    effects: [{ kind: 'strikeBack', usesReaction: true } as AnyEffect],
});

const waiting: PendingStrike = {
    kind: 'strike',
    id: 's1',
    ownerId: 'hero',
    abilityKey: ability.key,
    ability,
    targetId: 'goblin',
    attackKind: AttackType.MELEE,
    usesReaction: true,
    refundable: true,
    counted: true,
    round: 1,
};

const hero = () => {
    const p = creature('hero', { player: 'u1' });

    return armed({
        ...p,
        actionFlags: { ...p.actionFlags, hasUsedReaction: true },
        battleData: {
            ...p.battleData,
            resolvedAbilities: [ability],
            strikeBacks: 1,
            pendingChecks: [waiting],
        },
    });
};

const goblin = () => armed(creature('goblin', { enemy: true }));

// a hero of homm throws a level die besides the sword
const entered = { strike: { manualRoll: 18, damageRolls: [3, 4] } };

describe('check-roll of a strike back', () => {
    it('strikes with the thrown dice and logs the action', async () => {
        const w = world([hero(), goblin()]);

        const res = await w.roll([['hero', 's1', entered]], 'u1');

        expect(res.status).toBe(200);
        expect(openChecksOf(w.get('hero'))).toHaveLength(0);
        expect(w.get('goblin').combatStats.currentHp).toBeLessThan(10);
        expect(w.events[0]).toMatchObject({
            type: 'retaliation',
            actorId: 'hero',
        });
    });

    it('strikes on the server dice', async () => {
        const w = world([hero(), goblin()]);

        expect((await w.roll([['hero', 's1', 'auto']], 'u1')).status).toBe(200);
        expect(w.events[0]).toMatchObject({ type: 'retaliation' });
    });

    it.each([
        { strike: { manualRoll: 18, damageRolls: [9, 4] } },
        { strike: { manualRoll: 21 } },
        [4],
    ])('refuses %j and keeps the entry', async (dice) => {
        const w = world([hero(), goblin()]);

        expect((await w.roll([['hero', 's1', dice]], 'u1')).status).toBe(400);
        expect(openChecksOf(w.get('hero'))).toHaveLength(1);
    });

    it('gives the reaction back when the target is already down', async () => {
        const dead = goblin();

        const w = world([
            hero(),
            {
                ...dead,
                combatStats: {
                    ...dead.combatStats,
                    currentHp: 0,
                    status: 'dead',
                },
            },
        ]);

        await w.roll([['hero', 's1', 'auto']], 'u1');

        expect(openChecksOf(w.get('hero'))).toHaveLength(0);
        expect(w.get('hero').actionFlags.hasUsedReaction).toBe(false);
        expect(w.get('hero').battleData.strikeBacks).toBe(0);
    });

    it('queues the strike only after a successful check of a person', async () => {
        const gated = resolved({
            trigger: { event: 'hit', role: 'target' },
            effects: [
                {
                    kind: 'check',
                    dice: '1d10',
                    atLeast: 5,
                    success: [{ kind: 'strikeBack', usesReaction: false }],
                } as unknown as AnyEffect,
            ],
        });

        const p = armed(creature('hero', { player: 'u1' }));

        const w = world([
            withData(p, {
                resolvedAbilities: [gated],
                pendingChecks: [
                    {
                        ...entry('c1', 'hero', gated.key),
                        bonus: 0,
                        atLeast: 5,
                        event: {
                            type: 'hit',
                            actorId: 'goblin',
                            targetId: 'hero',
                            attackKind: AttackType.MELEE,
                            damage: 3,
                        },
                    },
                ],
            }),
            goblin(),
        ]);

        await w.roll([['hero', 'c1', [9]]], 'u1');

        expect(openChecksOf(w.get('hero'))[0]).toMatchObject({
            kind: 'strike',
            targetId: 'goblin',
        });
        expect(w.get('goblin').combatStats.currentHp).toBe(10);
    });
});
