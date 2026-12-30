import { findFlagsMany } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import {
    findParticipant,
    isActive,
    replaceParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import { refundUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type { StrikeBackRequest } from '@/lib/utils/abilities/engine/core/types';
import { newCheckId } from '@/lib/utils/abilities/registry/effects/check';
import { counterWeapon } from '@/lib/utils/battle/attack/counter-weapon';
import {
    MAX_PENDING_CHECKS,
    withoutEntry,
} from '@/lib/utils/battle/checks/queue';
import { refundStrike } from '@/lib/utils/battle/checks/strike-refund';
import { canPay, economyOf } from '@/lib/utils/battle/economy/access';
import { namedStrike } from '@/lib/utils/battle/log/mechanic-lines';
import type {
    AfterAttackCtx,
    AfterAttackResult,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { PendingStrike, StrikeContext } from '@/types/battle/checks';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface StrikeBackInput
    extends Pick<
        AfterAttackCtx,
        | 'participants'
        | 'attackerId'
        | 'defenderId'
        | 'criticalEffect'
        | 'round'
        | 'rules'
        | 'sceneState'
    > {
    attackKind: PendingStrike['attackKind'];
    map?: BattleMapConfig | null;
    requests: readonly StrikeBackRequest[];
    context: StrikeContext;
    strike: AfterAttackCtx['counterStrike'];
}

export type StrikeBackResult = AfterAttackResult & {
    queued: PendingStrike[];
};

interface Paid {
    participants: BattleParticipant[];
    /** Set when the answer was counted: how many one reaction pays for */
    allowed?: number;
}

/** Null when the reaction pays for no more answers this turn */
function payByReaction(
    ps: BattleParticipant[],
    owner: BattleParticipant,
    rules: StrikeBackInput['rules']
): Paid | null {
    const flags = findFlagsMany(withSelf(ps, owner), owner.basicInfo.id, [
        'unlimitedRetaliation',
        'extraRetaliations',
    ]);

    if (flags.unlimitedRetaliation.length) return { participants: ps };

    const used = owner.battleData.strikeBacks ?? 0;

    const allowed =
        1 + flags.extraRetaliations.reduce((n, f) => n + f.count, 0);

    if (!canPay(owner, { kind: 'reaction' }, rules) || used >= allowed)
        return null;

    const counted = {
        ...owner,
        battleData: { ...owner.battleData, strikeBacks: used + 1 },
    };

    return {
        allowed,
        participants: replaceParticipant(
            ps,
            used + 1 >= allowed
                ? economyOf(rules).spend(counted, { kind: 'reaction' }, rules)
                : counted
        ),
    };
}

function queueStrike(
    input: StrikeBackInput,
    request: StrikeBackRequest,
    paid: Paid
): StrikeBackResult | null {
    const { ownerId, ability, usesReaction, refundable } = request;

    const owner = findParticipant(paid.participants, ownerId);

    const queue = owner?.battleData.pendingChecks ?? [];

    const able = counterWeapon({
        ...input,
        participants: paid.participants,
        attack: { type: input.attackKind },
    });

    if (!owner || !able || queue.length >= MAX_PENDING_CHECKS) return null;

    const entry: PendingStrike = {
        kind: 'strike',
        id: newCheckId(),
        ownerId,
        abilityKey: ability.key,
        ability,
        targetId: input.attackerId,
        attackKind: input.attackKind,
        usesReaction,
        refundable,
        round: input.round,
        ...(paid.allowed && { counted: true, allowed: paid.allowed }),
    };

    return {
        participants: replaceParticipant(paid.participants, {
            ...owner,
            battleData: {
                ...owner.battleData,
                pendingChecks: [...queue, entry],
            },
        }),
        actions: [],
        sceneState: input.sceneState,
        queued: [entry],
    };
}

function tryAnswer(
    input: StrikeBackInput,
    request: StrikeBackRequest
): StrikeBackResult | null {
    const { participants, context, sceneState } = input;

    const owner = findParticipant(participants, request.ownerId);

    if (
        !owner ||
        request.ownerId !== input.defenderId ||
        context.blocked ||
        (request.usesReaction && !context.first)
    )
        return null;

    const paid = request.usesReaction
        ? payByReaction(participants, owner, input.rules)
        : { participants };

    if (!paid) return null;

    if (request.ability.rolls !== 'auto')
        return queueStrike(input, request, paid);

    const answer = input.strike(false, {
        participants: paid.participants,
        sceneState,
    });

    return (
        answer && {
            ...answer,
            actions: answer.actions.map((action) =>
                namedStrike(action, 'struckBy', {
                    rules: input.rules,
                    owner,
                    ability: request.ability,
                })
            ),
            queued: [],
        }
    );
}

/** One strike gets one answer: the first request that can be met; the others cost nothing */
export function answerStrikeBacks(input: StrikeBackInput): StrikeBackResult {
    let out: StrikeBackResult | null = null;

    const unused: StrikeBackRequest[] = [];

    for (const request of input.requests) {
        const answer: StrikeBackResult | null = out
            ? null
            : tryAnswer(input, request);

        if (answer) out = answer;
        else if (request.refundable) unused.push(request);
    }

    let participants = out?.participants ?? input.participants;

    for (const { ownerId, ability } of unused) {
        const owner = findParticipant(participants, ownerId);

        if (owner)
            participants = replaceParticipant(
                participants,
                refundUse(owner, ability.key, ability.limits?.pool)
            );
    }

    return {
        actions: [],
        sceneState: input.sceneState,
        queued: [],
        ...out,
        participants,
    };
}

const entryIds = (ps: readonly BattleParticipant[]) =>
    new Set(
        ps.flatMap((p) => p.battleData.pendingChecks?.map((c) => c.id) ?? [])
    );

export const isAnswered = (result: StrikeBackResult) =>
    !!result.actions.length || !!result.queued.length;

/** Tells the checks this strike opened what their strike back must respect */
export function markStrikeChecks(
    before: readonly BattleParticipant[],
    after: BattleParticipant[],
    ownerId: string,
    context: StrikeContext
): BattleParticipant[] {
    const known = entryIds(before);

    const strike = { ...context, id: newCheckId() };

    return after.map((p) => {
        const queue = p.battleData.pendingChecks;

        const opened = (c: NonNullable<typeof queue>[number]) =>
            c.kind !== 'strike' && c.ownerId === ownerId && !known.has(c.id);

        if (!queue?.some(opened)) return p;

        return {
            ...p,
            battleData: {
                ...p.battleData,
                pendingChecks: queue.map((c) =>
                    opened(c) ? { ...c, strike } : c
                ),
            },
        };
    });
}

/** The other checks of an answered strike may not answer it again */
export function blockStrikeChecks(
    ps: BattleParticipant[],
    strikeId: string
): BattleParticipant[] {
    return ps.map((p) => {
        const queue = p.battleData.pendingChecks;

        const sibling = (c: NonNullable<typeof queue>[number]) =>
            c.kind !== 'strike' && c.strike?.id === strikeId;

        if (!queue?.some(sibling)) return p;

        return {
            ...p,
            battleData: {
                ...p.battleData,
                pendingChecks: queue.map((c) =>
                    c.kind !== 'strike' && c.strike?.id === strikeId
                        ? { ...c, strike: { ...c.strike, blocked: true } }
                        : c
                ),
            },
        };
    });
}

/** A queued strike of which a side has fallen by the end of the attack is taken back */
export function dropLostStrikes(
    ps: BattleParticipant[],
    queued: readonly PendingStrike[],
    rules: StrikeBackInput['rules']
): BattleParticipant[] {
    const standing = (id: string) => {
        const p = findParticipant(ps, id);

        return !!p && isActive(p);
    };

    return queued
        .filter((s) => !standing(s.ownerId) || !standing(s.targetId))
        .reduce(
            (acc, s) =>
                refundStrike(withoutEntry(acc, s.ownerId, s.id), s, rules),
            ps
        );
}
