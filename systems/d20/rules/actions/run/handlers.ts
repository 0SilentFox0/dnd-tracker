import { type TimedEffectInput } from '@/lib/utils/abilities/engine/effects/timed-effects';
import { reject } from '@/lib/utils/battle/actions/errors';
import { actionReason } from '@/lib/utils/battle/actions/reasons';
import type {
    RunCoreActionInput,
    RunCoreActionResult,
} from '@/lib/utils/battle/actions/types';
import { effectName } from '@/lib/utils/battle/common/terms';
import { baseMovement } from '@/lib/utils/battle/grid/path';
import {
    applyRollUses,
    findParticipant,
    helpAttackEffect,
    isActive,
    joinLines,
    removeEffects,
    replaceParticipant,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import { actionSaveEffects, standUpCost } from '@/systems/d20/rules/actions/availability';
import { breakFreeTargets, runBreakFree } from '@/systems/d20/rules/actions/break-free';
import {
    disengageEffect,
    dodgeEffect,
    hiddenEffect,
} from '@/systems/d20/rules/actions/effects';
import {
    runEscape,
    runGrapple,
    runShove,
} from '@/systems/d20/rules/actions/grapple';
import type { CoreActionKey } from '@/systems/d20/rules/actions/keys';
import type { CoreActionBody } from '@/systems/d20/rules/actions/schema';
import { runStanch, stanchTargets } from '@/systems/d20/rules/actions/stanch';
import {
    studiableZones,
    studyDcOf,
    studyEffects,
} from '@/systems/d20/rules/actions/study';
import {
    passivePerception,
    rollCheck,
} from '@/systems/d20/rules/checks/roll-check';
import { rollEffectEnds } from '@/systems/d20/rules/saves/save-ends';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface ActionContext {
    actor: BattleParticipant;
    spent: BattleParticipant;
    participants: BattleParticipant[];
    map: RunCoreActionInput['map'];
    round: number;
    rules: RunCoreActionInput['rules'];
    rng: () => number;
    name: string;
    actionName: LogLine;
    done: (
        icon: string,
        next: BattleParticipant,
        tail?: LogLine
    ) => RunCoreActionResult;
}

type BodyOf<K extends CoreActionKey> = CoreActionBody extends infer B
    ? B extends { action: infer A }
        ? [K] extends [A]
            ? B
            : never
        : never
    : never;

type Handler<K extends CoreActionKey> = (
    ctx: ActionContext,
    body: BodyOf<K>
) => RunCoreActionResult;

const TIMED_ACTIONS = {
    disengage: { icon: '🛡', effect: disengageEffect },
    dodge: { icon: '🌀', effect: dodgeEffect },
} as const satisfies Record<
    string,
    { icon: string; effect: (id: string) => TimedEffectInput }
>;

function timed<K extends keyof typeof TIMED_ACTIONS>(key: K): Handler<K> {
    return ({ actor, spent, round, done }) => {
        const { icon, effect } = TIMED_ACTIONS[key];

        return done(
            icon,
            upsertLabeled(spent, effect(actor.basicInfo.id), round)
        );
    };
}

function grappleInput(ctx: ActionContext) {
    const { spent, participants, map, round, rules, rng } = ctx;

    return {
        actor: spent,
        participants: replaceParticipant(participants, spent),
        map,
        round,
        rules,
        rng,
    };
}

function asResult(r: {
    participants: BattleParticipant[];
    message: LogLine;
}): RunCoreActionResult {
    return { participants: r.participants, messages: [r.message] };
}

const dash: Handler<'dash'> = ({ spent, rules, done }) => {
    const gained = baseMovement(spent, rules);

    return done(
        '🏃',
        {
            ...spent,
            battleData: {
                ...spent.battleData,
                extraMovement: (spent.battleData.extraMovement ?? 0) + gained,
            },
        },
        textRef('battleActions.core.dashTail', { gained })
    );
};

const help: Handler<'help'> = (
    { actor, spent, participants, round, name, actionName },
    body
) => {
    const target =
        findParticipant(participants, body.targetId) ??
        reject(actionReason('targetMissing'));

    const withSpent = replaceParticipant(participants, spent);

    const helped = upsertLabeled(
        findParticipant(withSpent, target.basicInfo.id) ?? target,
        {
            ...helpAttackEffect(actor.basicInfo.id),
            source: { participantId: actor.basicInfo.id, name },
        },
        round
    );

    return {
        participants: replaceParticipant(withSpent, helped),
        messages: [
            textRef('battleActions.core.help', {
                name,
                action: actionName,
                target: target.basicInfo.name,
            }),
        ],
    };
};

const freeAlly: Handler<'freeAlly'> = (
    { spent, participants, name, actionName },
    body
) => {
    const target =
        findParticipant(participants, body.targetId) ??
        reject(actionReason('targetMissing'));

    const { participant, removed } = removeEffects(
        target,
        (e) => !!e.endsOn?.includes('allyHelp')
    );

    return {
        participants: replaceParticipant(
            replaceParticipant(participants, spent),
            participant
        ),
        messages: [
            textRef('battleActions.core.freeAlly', {
                name,
                action: actionName,
                target: target.basicInfo.name,
                effects: joinLines(removed.map(effectName), ', '),
            }),
        ],
    };
};

const saveAgain: Handler<'saveAgain'> = ({
    actor,
    spent,
    participants,
    rules,
    rng,
    round,
    done,
}) => {
    let ps = replaceParticipant(participants, spent);

    const lines: LogLine[] = [];

    for (const e of actionSaveEffects(actor)) {
        const current = findParticipant(ps, actor.basicInfo.id) ?? spent;

        const r = rollEffectEnds(current, e.id, ps, rules, rng, round);

        ps = applyRollUses(replaceParticipant(ps, r.participant), r.uses, round);
        lines.push(...r.messages);
    }

    const result = done(
        '🎲',
        findParticipant(ps, actor.basicInfo.id) ?? spent
    );

    return {
        participants: ps,
        messages: [...result.messages, ...lines],
    };
};

const standUp: Handler<'standUp'> = ({ actor, rules, done }) => {
    const { participant } = removeEffects(actor, (e) =>
        e.effects.some((m) => m.type === 'prone')
    );

    return done('🧍', {
        ...participant,
        battleData: {
            ...participant.battleData,
            movementUsed:
                (participant.battleData.movementUsed ?? 0) +
                standUpCost(actor, rules),
        },
    });
};

const hide: Handler<'hide'> = ({
    actor,
    spent,
    participants,
    rules,
    rng,
    round,
    map,
    done,
}) => {
    const dc = Math.max(
        0,
        ...participants
            .filter(
                (p) => p.basicInfo.side !== actor.basicInfo.side && isActive(p)
            )
            .map((p) => passivePerception(p, participants, rules))
    );

    const check = rollCheck({
        actor,
        subject: { skill: 'stealth' },
        participants,
        rules,
        rng,
        round,
        needed: dc,
        map,
    });

    const params = { total: check.total, dc };

    const result =
        check.total < dc
            ? done('🫥', spent, textRef('battleActions.core.hideSpotted', params))
            : done(
                  '🫥',
                  upsertLabeled(spent, hiddenEffect(actor.basicInfo.id), round),
                  textRef('battleActions.core.hideHidden', params)
              );

    if (!check.uses && !check.rollModLines) return result;

    return {
        ...result,
        participants: applyRollUses(result.participants, check.uses, round),
        messages: [...result.messages, ...(check.rollModLines ?? [])],
    };
};

const study: Handler<'study'> = ({
    actor,
    spent,
    participants,
    rules,
    rng,
    round,
    map,
    done,
}) => {
    let seen = map;

    let ps = replaceParticipant(participants, spent);

    const lines: LogLine[] = [];

    for (const [zoneId, zone] of studiableZones(map, actor, rules)) {
        const dc = studyDcOf(zone);

        const check = rollCheck({
            actor,
            subject: { skill: 'investigation' },
            participants,
            rules,
            rng,
            round,
            needed: dc,
            map,
        });

        const found = check.total >= dc;

        const live = seen?.spellZones?.[zoneId];

        if (found && seen && live)
            seen = {
                ...seen,
                spellZones: {
                    ...seen.spellZones,
                    [zoneId]: {
                        ...live,
                        seenThroughBy: [
                            ...(live.seenThroughBy ?? []),
                            actor.basicInfo.id,
                        ],
                    },
                },
            };

        if (check.uses) ps = applyRollUses(ps, check.uses, round);

        lines.push(
            textRef(
                found
                    ? 'battleActions.core.studySeen'
                    : 'battleActions.core.studyFooled',
                { spell: zone.spellName, total: check.total, dc }
            ),
            ...(check.rollModLines ?? [])
        );
    }

    for (const effect of studyEffects(actor)) {
        const dc = effect.dotDamage?.studyDc ?? 10;

        const check = rollCheck({
            actor,
            subject: { skill: 'investigation' },
            participants,
            rules,
            rng,
            round,
            needed: dc,
            map,
        });

        const found = check.total >= dc;

        if (check.uses) ps = applyRollUses(ps, check.uses, round);

        const self = findParticipant(ps, actor.basicInfo.id);

        if (found && self)
            ps = replaceParticipant(
                ps,
                removeEffects(self, (e) => e.id === effect.id).participant
            );

        lines.push(
            textRef(
                found
                    ? 'battleActions.core.studySeen'
                    : 'battleActions.core.studyFooled',
                { spell: effect.name, total: check.total, dc }
            ),
            ...(check.rollModLines ?? [])
        );
    }

    const result = done('🔍', spent);

    return {
        participants: ps,
        messages: [...result.messages, ...lines],
        ...(seen && seen !== map && { map: seen }),
    };
};

const breakFree: Handler<'breakFree'> = (
    { actor, spent, participants, rng, rules, map, done },
    body
) => {
    const ps = replaceParticipant(participants, spent);

    const result = runBreakFree({
        actor,
        participants: ps,
        targetId: body.targetId ?? breakFreeTargets(actor, ps, map)[0]?.basicInfo.id,
        rng,
        rules,
        map,
    });

    return {
        participants: result.participants,
        messages: done('🪢', spent, result.message).messages,
    };
};

const stanch: Handler<'stanch'> = (
    { actor, spent, participants, rules, rng, round, map, done },
    body
) => {
    const ps = replaceParticipant(participants, spent);

    const result = runStanch({
        actor,
        participants: ps,
        targetId: body.targetId ?? stanchTargets(actor, ps, map)[0]?.basicInfo.id,
        rules,
        rng,
        round,
        map,
    });

    const [tail, ...rest] = result.messages;

    return {
        participants: result.participants,
        messages: [...done('🩹', spent, tail).messages, ...rest],
    };
};

const ready: Handler<'ready'> = ({ spent, round, done }) =>
    done('⏳', {
        ...spent,
        battleData: {
            ...spent.battleData,
            readied: { kind: 'attack' as const, round },
        },
    });

export const CORE_ACTION_HANDLERS: { [K in CoreActionKey]: Handler<K> } = {
    dash,
    disengage: timed('disengage'),
    dodge: timed('dodge'),
    help,
    freeAlly,
    standUp,
    hide,
    ready,
    grapple: (ctx, body) =>
        asResult(runGrapple({ ...grappleInput(ctx), targetId: body.targetId })),
    shove: (ctx, body) =>
        asResult(
            runShove({
                ...grappleInput(ctx),
                targetId: body.targetId,
                mode: body.mode,
            })
        ),
    escape: (ctx) => asResult(runEscape(grappleInput(ctx))),
    saveAgain,
    study,
    breakFree,
    stanch,
};
