import { describe, expect, it, vi } from 'vitest';

import { creature, entry, withData, world } from './world';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema';
import { SWORD, swordUnit } from '@/lib/utils/battle/attack/__tests__/helpers';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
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

    it('refuses thrown dice where the server judges', async () => {
        const w = world([hero(), goblin()], {}, {
            rules: { ...DEFAULT_RULES, system: { key: 'wfrp' } },
        });

        expect((await w.roll([['hero', 's1', entered]], 'u1')).status).toBe(400);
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

describe('one strike gets one answer across checks', () => {
    const DIRECT = { kind: 'strikeBack', usesReaction: false } as AnyEffect;

    const gatedBy = (id: string) =>
        resolved(
            {
                id,
                trigger: { event: 'attack', phase: 'after', role: 'target' },
                rolls: 'player',
                effects: [
                    {
                        kind: 'check',
                        dice: '1d10',
                        atLeast: 5,
                        success: [DIRECT],
                    } as unknown as AnyEffect,
                ],
            },
            { id }
        );

    const direct = resolved(
        {
            trigger: { event: 'attack', phase: 'after', role: 'target' },
            rolls: 'auto',
            effects: [DIRECT],
        },
        { id: 'direct' }
    );

    /** A sword strike of `a` at `d`, whose abilities may answer it */
    const struck = (abilities: ReturnType<typeof resolved>[]) =>
        runAttackPhase({
            battle: {
                initiativeOrder: [
                    swordUnit('a', ParticipantSide.ALLY, []),
                    swordUnit('d', ParticipantSide.ENEMY, abilities),
                ],
                currentRound: 1,
                currentTurnIndex: 0,
            },
            data: {
                attackerId: 'a',
                targetId: 'd',
                attackId: 'sw',
                d20Roll: 15,
                damageRolls: [4],
            },
            battleId: 'b1',
            userId: 'dm',
            isDM: true,
            rules: { ...DEFAULT_RULES, system: { key: 'dnd5e' } },
            rng: () => 0.85,
        });

    const queueOf = (p: BattleParticipant) =>
        openChecksOf(p).map((c) => c.kind ?? 'check');

    const checksOf = (p: BattleParticipant) =>
        openChecksOf(p).filter((c) => c.kind !== 'strike');

    it('blocks the check of a strike that was answered at once', () => {
        const phase = struck([gatedBy('c1'), direct]);

        const [, d] = phase.finalInitiativeOrder;

        expect(phase.allBattleActions).toHaveLength(2);
        expect(checksOf(d)).toMatchObject([{ strike: { blocked: true } }]);
    });

    const twoChecks = () => {
        const w = world(
            struck([gatedBy('c1'), gatedBy('c2')]).finalInitiativeOrder
        );

        const [first, second] = checksOf(w.get('d')).map((c) => c.id);

        return { w, first, second };
    };

    it.each([false, true])(
        'queues one strike for two checks (one request: %s)',
        async (together) => {
            const { w, first, second } = twoChecks();

            const rolls: Parameters<typeof w.roll>[0] = [
                ['d', first, [9]],
                ['d', second, [9]],
            ];

            if (together) await w.roll(rolls);
            else for (const roll of rolls) await w.roll([roll]);

            expect(queueOf(w.get('d'))).toEqual(['strike']);
        }
    );

    it('leaves the answer to the second check when the first fails', async () => {
        const { w, first, second } = twoChecks();

        await w.roll([['d', first, [2]]]);
        await w.roll([['d', second, [9]]]);

        expect(queueOf(w.get('d'))).toEqual(['strike']);
    });
});
