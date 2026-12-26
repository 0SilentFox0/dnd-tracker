import { ParticipantSide } from '@/lib/constants/battle';
import type { CheckRollInput } from '@/lib/schemas/battle/battles';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { prepareSave } from '@/lib/server/battles/store/prepare-save';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { PendingCheck } from '@/types/battle/checks';

export const effect = (over: Record<string, unknown> = {}) =>
    ({
        kind: 'check',
        dice: '1d10',
        bonus: 2,
        atLeast: 11,
        success: [{ kind: 'heal', amount: 5 }],
        failure: [{ kind: 'dealDamage', amount: 3, damageType: 'psychic' }],
        ...over,
    }) as unknown as Ability['effects'][number];

export const morale = (over?: Record<string, unknown>) =>
    resolved({ trigger: { event: 'turnStart' }, effects: [effect(over)] });

export const entry = (
    id: string,
    ownerId: string,
    abilityKey: string
): PendingCheck => ({
    id,
    ownerId,
    abilityKey,
    effectIndex: 0,
    event: { type: 'turnStart', actorId: ownerId },
    round: 1,
    depth: 0,
    dice: '1d10',
    bonus: 2,
    atLeast: 11,
});

export function creature(
    id: string,
    who: { player?: string; enemy?: boolean },
    opts: { checks?: string[]; over?: Record<string, unknown> } = {}
): BattleParticipant {
    const ability = morale(opts.over);

    const p = makeParticipant({
        id,
        hp: 10,
        side: who.enemy ? ParticipantSide.ENEMY : ParticipantSide.ALLY,
        abilities: [ability],
    });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, controlledBy: who.player ?? 'dm' },
        battleData: {
            ...p.battleData,
            ...(opts.checks && {
                pendingChecks: opts.checks.map((c) =>
                    entry(c, id, ability.key)
                ),
            }),
        },
    };
}

export const withData = (
    p: BattleParticipant,
    data: Partial<BattleParticipant['battleData']>
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, ...data },
});

/** The battle lives in memory: every save becomes the next load */
export function world(
    participants: BattleParticipant[],
    scene: Partial<LoadedBattle['scene']> = {},
    meta: Partial<LoadedBattle['meta']> = {}
) {
    let state: LoadedBattle = {
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex: 0,
            version: 3,
            eventSeq: 4,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
            ...scene,
        },
        meta: {
            name: 'battle',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: DEFAULT_RULES,
            critChoiceByDm: false,
            map: null,
            createdAt: new Date('2026-01-01'),
            ...meta,
        },
        participants,
        pending: [],
        isDM: false,
    };

    const events: { resultText: string; details: unknown }[] = [];

    const send = async (
        operation: string,
        body: unknown = {},
        userId = 'dm',
        participantId?: string
    ) => {
        const deps: PipelineDeps = {
            getUserId: async () => userId,
            rateLimit: async () => ({
                allowed: true,
                count: 1,
                limit: 30,
                retryAfterSeconds: 10,
            }),
            loadBattle: async () => ({
                ...state,
                isDM: userId === 'dm',
                isMember: true,
            }),
            saveBattle: async (before, outcome) => {
                const saved = prepareSave(before, outcome);

                events.push(...saved.events);
                state = {
                    ...before,
                    scene: {
                        ...before.scene,
                        ...saved.delta.scene,
                        version: saved.delta.version,
                        eventSeq: before.scene.eventSeq + saved.events.length,
                    },
                    participants: outcome.participants,
                    pending: outcome.pending,
                };

                return saved.delta;
            },
            publish: () => {},
            loadRecentEvents: async () => [],
        };

        const res = await runBattleMutation(
            new Request('http://x/api', {
                method: 'POST',
                body: JSON.stringify(body),
            }),
            {
                params: { id: 'c1', battleId: 'b1', participantId },
                operation,
            },
            deps
        );

        return { status: res.status, json: await res.json() };
    };

    const roll = (
        rolls: [string, string, CheckRollInput['rolls'][number]['dice']][],
        userId = 'dm'
    ) =>
        send(
            'check-roll',
            {
                rolls: rolls.map(([participantId, checkId, dice]) => ({
                    participantId,
                    checkId,
                    dice,
                })),
            },
            userId
        );

    return {
        send,
        roll,
        events,
        loaded: () => state,
        get: (id: string) =>
            state.participants.find((p) => p.basicInfo.id === id)!,
        scene: () => state.scene,
    };
}
