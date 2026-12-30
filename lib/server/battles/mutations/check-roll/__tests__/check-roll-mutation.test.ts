import { describe, expect, it, vi } from 'vitest';

import { creature, effect, entry, withData, world } from './world';

import '@/lib/server/systems/registry';
import { AttackType, CombatStatus } from '@/lib/constants/battle';
import { createCheckRollMutation } from '@/lib/server/battles/mutations/check-roll/check-roll-mutation';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { redactParticipantsForViewer } from '@/lib/utils/battle/view/redaction/redact-participants';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: vi.fn(async () => 'uk'),
}));

const hero = (checks?: string[], over?: Record<string, unknown>) =>
    creature('hero', { player: 'u1' }, { checks, over });

const other = (checks?: string[]) =>
    creature('other', { player: 'u2' }, { checks });

const goblin = (checks?: string[]) =>
    creature('goblin', { enemy: true }, { checks });

const turnInput = (participants: BattleParticipant[]) => ({
    participants,
    pending: [],
    scene: world(participants).scene(),
    rules: DEFAULT_RULES,
});

/** The pause step alone: the battle before a mutation and what the mutation left */
function settle(
    before: BattleParticipant[],
    after: BattleParticipant[],
    over: Partial<MutationResult> = {},
    scene: Partial<LoadedBattle['scene']> = {}
) {
    return settleCheckPause(
        world(before, scene).loaded(),
        { participants: after, pending: [], events: [], ...over },
        Math.random
    );
}

describe('check-roll', () => {
    it('counts the own roll and empties the queue', async () => {
        const w = world([hero(['c1']), goblin()]);

        const res = await w.roll([['hero', 'c1', [9]]], 'u1');

        expect(res.status).toBe(200);
        expect(w.get('hero').combatStats.currentHp).toBe(15);
        expect(openChecksOf(w.get('hero'))).toHaveLength(0);
    });

    it('rolls on the server when asked to', async () => {
        const w = world([hero(['c1']), goblin()]);

        const res = await w.roll([['hero', 'c1', 'auto']], 'u1');

        expect(res.status).toBe(200);
        expect([7, 15]).toContain(w.get('hero').combatStats.currentHp);
    });

    it('refuses the roll of somebody else', async () => {
        const w = world([hero(['c1']), goblin()]);

        const res = await w.roll([['hero', 'c1', [9]]], 'u2');

        expect(res.status).toBe(403);
        expect(openChecksOf(w.get('hero'))).toHaveLength(1);
    });

    it.each([[[11]], [[5, 5]]])(
        'refuses the dice %j of a d10',
        async (dice) => {
            const w = world([hero(['c1']), goblin()]);

            expect((await w.roll([['hero', 'c1', dice]], 'u1')).status).toBe(
                400
            );
        }
    );

    it('answers a second click with a refusal and changes nothing', async () => {
        const w = world([hero(['c1']), goblin()]);

        await w.roll([['hero', 'c1', [9]]], 'u1');

        const res = await w.roll([['hero', 'c1', [9]]], 'u1');

        expect(res).toMatchObject({
            status: 422,
            json: { error: expect.any(String) },
        });
        expect(w.get('hero').combatStats.currentHp).toBe(15);
    });

    it('keeps both answers of two players', async () => {
        const w = world([hero(['c1']), other(['c2']), goblin()]);

        await w.roll([['hero', 'c1', [9]]], 'u1');
        await w.roll([['other', 'c2', [1]]], 'u2');

        expect(w.get('hero').combatStats.currentHp).toBe(15);
        expect(w.get('other').combatStats.currentHp).toBe(7);
    });

    it('takes two entries in one request, and the DM rolls for a player', async () => {
        const w = world([hero(['c1']), goblin(['c2'])]);

        const res = await w.roll([
            ['hero', 'c1', [9]],
            ['goblin', 'c2', [1]],
        ]);

        expect(res.status).toBe(200);
        expect(w.get('hero').combatStats.currentHp).toBe(15);
        expect(w.get('goblin').combatStats.currentHp).toBe(7);
    });

    it('applies the summon that a resolved check leads to', async () => {
        const raise = resolved(
            {
                trigger: { event: 'kill', role: 'killer' },
                effects: [{ kind: 'summon', unitId: 'u-1' }],
            },
            { id: 's2' }
        );

        const owner = goblin();

        const w = world([
            withData(hero(['c1']), {
                pendingChecks: [
                    entry(
                        'c1',
                        'goblin',
                        owner.battleData.resolvedAbilities![0].key
                    ),
                ],
            }),
            {
                ...owner,
                battleData: {
                    ...owner.battleData,
                    resolvedAbilities: [
                        ...owner.battleData.resolvedAbilities!,
                        raise,
                    ],
                },
            },
        ]);

        const loadPool = vi.fn(async () => ({ units: [], races: [] }));

        const { scene, meta, participants, pending } = w.loaded();

        await createCheckRollMutation({ loadPool })(
            {
                scene,
                meta,
                participants: participants.map((p) =>
                    p.basicInfo.id === 'hero'
                        ? {
                              ...p,
                              combatStats: { ...p.combatStats, currentHp: 3 },
                          }
                        : p
                ),
                pending,
                userId: 'dm',
                isDM: true,
            },
            { rolls: [{ participantId: 'hero', checkId: 'c1', dice: [1] }] }
        );

        expect(loadPool).toHaveBeenCalledWith(
            'c1',
            expect.objectContaining({ unitIds: ['u-1'] })
        );
    });

    it('can be answered while the battle waits for the DM', async () => {
        const downed = goblin();

        const reserve = { ...downed.basicInfo };

        const w = world([
            hero(['c1']),
            {
                ...downed,
                basicInfo: reserve,
                combatStats: {
                    ...downed.combatStats,
                    currentHp: 0,
                    status: CombatStatus.DEAD,
                },
            },
        ]);

        expect((await w.roll([['hero', 'c1', [9]]], 'u1')).status).toBe(200);
    });
});

describe('the pause', () => {
    const paused = () => [hero(), goblin(['c1'])];

    it('refuses actions', async () => {
        const w = world(paused());

        const res = await w.send('next-turn');

        expect(res).toMatchObject({
            status: 422,
            json: { code: 'check_pending' },
        });
    });

    it('lets the DM kill the one who is waited for, and the held turn goes on', async () => {
        const w = world([
            withData(hero(), { turnResume: 'advance' }),
            goblin(['c1']),
            other(),
            creature('orc', { enemy: true }),
        ]);

        const res = await w.send(
            'participants.patch',
            { kill: true },
            'dm',
            'goblin'
        );

        expect(res.status).toBe(200);
        expect(w.scene().turnIndex).toBe(2);
        expect(w.get('hero').battleData.turnResume).toBeUndefined();
    });

    it('passes the turn only after the answer when the action had ended it', async () => {
        const sword = {
            id: 'sw',
            name: 'sword',
            type: AttackType.MELEE,
            attackBonus: 30,
            damageDice: '1d4',
            damageType: 'slashing',
        };

        const dodge = resolved({
            trigger: { event: 'attack', phase: 'after', role: 'target' },
            effects: [effect()],
        });

        const w = world([
            withData(hero(), { attacks: [sword] }),
            withData(goblin(), { resolvedAbilities: [dodge] }),
        ]);

        const attack = await w.send(
            'attack',
            {
                attackerId: 'hero',
                targetId: 'goblin',
                attackId: 'sw',
                d20Roll: 10,
                damageRolls: [1],
                endTurn: true,
            },
            'u1'
        );

        expect(attack.status).toBe(200);
        expect(openChecksOf(w.get('goblin'))).toHaveLength(1);
        expect(w.scene().turnIndex).toBe(0);

        await w.roll([['goblin', openChecksOf(w.get('goblin'))[0].id, [9]]]);

        expect(w.scene().turnIndex).toBe(1);
    });

    it('keeps the turn of a participant nothing forces', async () => {
        const w = world([
            withData(hero(['c1']), { turnResume: 'forced' }),
            goblin(),
        ]);

        await w.roll([['hero', 'c1', [9]]], 'u1');

        expect(w.scene().turnIndex).toBe(0);
        expect(w.get('hero').battleData.turnResume).toBeUndefined();
    });

    it('passes the turn when a failed check halts the current one', async () => {
        const w = world([
            withData(
                hero(['c1'], {
                    failure: [{ kind: 'forcedAction', action: 'halt' }],
                }),
                { turnResume: 'forced' }
            ),
            goblin(),
        ]);

        await w.roll([['hero', 'c1', [1]]], 'u1');

        expect(w.scene().turnIndex).toBe(1);
    });

    it('holds the next participant until they answer', async () => {
        const w = world([hero(), goblin(), other()]);

        await w.send('next-turn');

        const [check] = openChecksOf(w.get('goblin'));

        expect((await w.send('next-turn')).status).toBe(422);
        expect(w.scene().turnIndex).toBe(1);

        await w.roll([['goblin', check.id, [9]]]);

        expect((await w.send('next-turn')).status).toBe(200);
        expect(w.scene().turnIndex).toBe(2);
    });
});

describe('turn timer', () => {
    const ago = (seconds: number) => Date.now() - seconds * 1000;

    it('stamps the moment the pause began on the current participant', () => {
        const out = settle([hero(), goblin()], [hero(), goblin(['c1'])]);

        expect(out.participants[0].battleData.turnPausedAt).toBeGreaterThan(
            ago(5)
        );
    });

    it('gives back only the time the battle waited for a roll', async () => {
        const startedAt = new Date(ago(600));

        const w = world(
            [withData(hero(['c1']), { turnPausedAt: ago(540) }), goblin()],
            { turnStartedAt: startedAt }
        );

        await w.roll([['hero', 'c1', [9]]], 'u1');

        const elapsed = Date.now() - w.scene().turnStartedAt!.getTime();

        expect(elapsed).toBeGreaterThanOrEqual(60_000);
        expect(elapsed).toBeLessThan(65_000);
        expect(w.get('hero').battleData.turnPausedAt).toBeUndefined();
    });

    it.each([
        ['rollback', { history: { cancelFromSeq: 1 } }],
        ['complete', { scene: { status: 'completed' as const } }],
    ])('forgets the stamp on %s', (_name, over) => {
        const paused = [withData(hero(), { turnPausedAt: ago(60) }), goblin()];

        const out = settle(paused, paused, over);

        expect(out.participants[0].battleData.turnPausedAt).toBeUndefined();
    });

    it('holds the first turn of a battle that starts with a check', () => {
        const out = settle(
            [],
            [hero(['c1']), goblin()],
            { history: { clear: true }, scene: { status: 'active' } },
            { status: 'prepared' }
        );

        expect(out.participants[0].battleData.turnResume).toBe('forced');
    });
});

describe('privacy', () => {
    it('tells a player who waits for which ability, without the numbers', () => {
        const [seen] = redactParticipantsForViewer(
            {
                userId: 'u1',
                isDM: false,
                readOnly: false,
                canSeeEnemyHp: false,
            },
            [goblin(['c1'])],
            DEFAULT_RULES
        );

        const [check] = seen.battleData.pendingChecks!;

        expect(check).toMatchObject({
            id: 'c1',
            dice: '',
            bonus: 0,
            atLeast: 0,
            fallback: { name: expect.any(String), effects: [] },
        });
        expect(JSON.stringify(seen)).not.toContain('"atLeast":11');
        expect(seen.battleData.resolvedAbilities).toHaveLength(1);
    });
});

describe('turns of the server wait', () => {
    it('does not pass a turn that an action ends while a check is open', () => {
        const out = advanceTurn(turnInput([hero(), goblin(['c1'])]));

        expect(out.scene.turnIndex).toBe(0);
        expect(out.participants[0].battleData.turnResume).toBe('advance');
    });

    it('stops the loop on the participant whose turn begins with an open check', () => {
        const out = advanceTurn(turnInput([hero(), goblin(), other()]));

        expect(out.scene.turnIndex).toBe(1);
        expect(openChecksOf(out.participants[1])).toHaveLength(1);
        expect(out.participants[1].battleData.turnResume).toBe('forced');
    });

    it('plays the forced turn after the last answer and moves on', async () => {
        const forced = withData(hero(['c1']), {
            turnResume: 'forced',
            forcedAction: { action: 'attackRandom' },
        });

        const w = world([forced, goblin()]);

        await w.roll([['hero', 'c1', [9]]], 'u1');

        expect(w.scene().turnIndex).toBe(1);
    });

    it('rolls back while somebody is waited for', async () => {
        const def = await getBattleOperation('rollback', {
            id: 'c1',
            battleId: 'b1',
        });

        expect(def.allowWhileCheckPending).toBe(true);
    });

    it('sends only the queue of a participant whose queue changed', async () => {
        const paused = withData(hero(['c1', 'c2']), { turnPausedAt: 1 });

        const w = world([paused, goblin()]);

        const res = await w.roll([['hero', 'c1', [9]]], 'u1');

        const [patch] = res.json.delta.patched;

        expect(Object.keys(patch.battleData)).toEqual(['pendingChecks']);
    });
});
