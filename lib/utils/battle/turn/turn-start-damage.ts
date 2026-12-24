import {
    applyDOTEffects,
    applyHOTEffects,
    armEffects,
    countDownAtTurnStart,
} from './effects';
import { runTurnHooks } from './hooks';

import { CombatStatus } from '@/lib/constants/battle';
import {
    findParticipant,
    replaceParticipant,
    sitsOutTurn,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { dropBreakOnDamage } from '@/lib/utils/abilities/engine/effects/hp';
import {
    damageTakenEvent,
    healedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import {
    hazardHit,
    hazardLabel,
    hazardUnder,
} from '@/lib/utils/battle/grid/hazard';
import { hasAnchors } from '@/lib/utils/battle/spell/anchored-zone';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { zoneCasterTurnStart } from '@/lib/utils/battle/spell/zone-schedule';
import { zoneTurnStart } from '@/lib/utils/battle/spell/zone-triggers';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface StartOfTurnHazard {
    message: LogLine;
    damage: number;
    hpBefore: number;
    label: LogLine;
    damageType: string;
}

/** The one who starts the turn and what has happened to them so far; every step writes into it. */
interface StartOfTurnDamage {
    participant: BattleParticipant;
    others: BattleParticipant[];
    damageMessages: LogLine[];
    healMessages: LogLine[];
    expiredEffects: LogLine[];
    hazard?: StartOfTurnHazard;
    killedByRules: boolean;
    systemDowned: boolean;
    systemSkip: boolean;
    systemPending: boolean;
    events: AbilityEvent[];
    map?: BattleMapConfig;
}

interface TurnStartCtx {
    round: number;
    rng: Rng;
    map: BattleMapConfig | null | undefined;
    rules: Ruleset;
}

export function applyStartOfTurnDamage(
    participant: BattleParticipant,
    others: BattleParticipant[],
    ctx: TurnStartCtx
): StartOfTurnDamage {
    const run: StartOfTurnDamage = {
        participant,
        others,
        damageMessages: [],
        healMessages: [],
        expiredEffects: [],
        killedByRules: false,
        systemDowned: false,
        systemSkip: false,
        systemPending: false,
        events: [],
    };

    landPendingHits(run, ctx);

    const { status } = run.participant.combatStats;

    if (
        status === CombatStatus.DEAD ||
        status === CombatStatus.UNCONSCIOUS ||
        sitsOutTurn(run.participant, ctx.round)
    )
        return run;

    tickDot(run, ctx);
    runStartHooks(run, ctx);
    hurtByHazard(run, ctx);
    fireZones(run, ctx);
    tickHot(run);

    const counted = countDownAtTurnStart(run.participant);

    run.expiredEffects = counted.expired;
    run.participant = armEffects(counted.participant);

    return run;
}

const everyone = (run: StartOfTurnDamage): BattleParticipant[] =>
    replaceParticipant(run.others, run.participant);

function takeOver(
    run: StartOfTurnDamage,
    participants: BattleParticipant[]
): void {
    run.others = participants;
    run.participant =
        findParticipant(participants, run.participant.basicInfo.id) ??
        run.participant;
}

const isDead = (p: BattleParticipant): boolean =>
    p.combatStats.status === CombatStatus.DEAD;

function pushEvent(run: StartOfTurnDamage, event: AbilityEvent | null): void {
    if (event) run.events.push(event);
}

function landPendingHits(
    run: StartOfTurnDamage,
    { round, rng, rules }: TurnStartCtx
): void {
    if (!run.participant.battleData.pendingHits?.length) return;

    const hits = resolvePendingHits(
        everyone(run),
        run.participant.basicInfo.id,
        { round, rng, rules }
    );

    takeOver(run, hits.participants);
    run.damageMessages.push(...hits.messages);
}

function tickDot(
    run: StartOfTurnDamage,
    { rng, rules }: TurnStartCtx
): void {
    const before = run.participant;

    const dot = applyDOTEffects(before, run.others, rng);

    const amount = before.combatStats.currentHp - dot.newHp;

    const hurt = dropBreakOnDamage(
        {
            ...before,
            combatStats: { ...before.combatStats, currentHp: dot.newHp },
        },
        amount
    );

    const consequences =
        amount > 0
            ? applyDamageConsequences({
                  before,
                  after: hurt,
                  amount,
                  rules,
                  rng,
                  participants: run.others,
              })
            : null;

    const source = before.battleData.activeEffects.find((e) => e.dotDamage);

    pushEvent(
        run,
        damageTakenEvent({
            actorId: source?.source?.participantId ?? null,
            targetId: before.basicInfo.id,
            amount,
            damageType: source?.dotDamage?.damageType,
        })
    );
    run.participant = consequences?.participant ?? hurt;
    run.others = consequences?.participants ?? run.others;
    run.killedByRules = isDead(run.participant);
    run.damageMessages.push(
        ...dot.damageMessages,
        ...(consequences?.messages ?? [])
    );
}

function runStartHooks(
    run: StartOfTurnDamage,
    { round, rng, rules }: TurnStartCtx
): void {
    const hooks = ruleSystemOf(rules).combat.turn?.onTurnStart;

    if (!hooks) return;

    const ticks = runTurnHooks(hooks, {
        participants: everyone(run),
        id: run.participant.basicInfo.id,
        round,
        rng,
        rules,
        applyDamage: applyDamageConsequences,
    });

    takeOver(run, ticks.participants);
    run.damageMessages.push(...ticks.messages);
    run.systemDowned = ticks.downed === true;
    run.systemSkip = ticks.skipTurn === true;
    run.systemPending = ticks.pending === true;
}

function hurtByHazard(
    run: StartOfTurnDamage,
    { round, rng, map, rules }: TurnStartCtx
): void {
    const before = run.participant;

    if (!map || before.combatStats.currentHp <= 0) return;

    const hazard = hazardUnder(map, before, undefined, {
        participants: run.others,
        rules,
    });

    const hit =
        hazard && hazardHit(before, hazard, round, run.others, rng, rules);

    if (!hit) return;

    run.hazard = {
        message: hit.message,
        damage: hit.damage,
        hpBefore: before.combatStats.currentHp,
        label: hazardLabel(hazard.label),
        damageType: hazard.damage?.type ?? '',
    };
    pushEvent(
        run,
        damageTakenEvent({
            actorId: hazard.damage?.casterId ?? null,
            targetId: before.basicInfo.id,
            amount: hit.damage,
            damageType: hazard.damage?.type,
        })
    );
    run.participant = hit.participant;
    run.others = hit.participants;
    run.killedByRules = isDead(run.participant);
    run.damageMessages.push(...hit.consequences);
}

function fireZones(
    run: StartOfTurnDamage,
    { round, rng, map, rules }: TurnStartCtx
): void {
    if (
        !map ||
        !(map.spellZones || hasAnchors([...run.others, run.participant])) ||
        run.participant.combatStats.currentHp <= 0
    )
        return;

    const id = run.participant.basicInfo.id;

    const zones = zoneTurnStart(map, everyone(run), id, { round, rng, rules });

    const sched = zoneCasterTurnStart({
        map: zones.map ?? map,
        participants: zones.participants,
        casterId: id,
        round,
        rng,
        rules,
    });

    if (sched.map && sched.map !== map) run.map = sched.map;

    takeOver(run, sched.participants);
    run.killedByRules = isDead(run.participant);
    run.damageMessages.push(...zones.messages, ...sched.messages);
}

function tickHot(run: StartOfTurnDamage): void {
    const before = run.participant;

    const hot = applyHOTEffects(before, everyone(run));

    pushEvent(
        run,
        healedEvent({
            actorId:
                before.battleData.activeEffects.find(
                    (e) => e.hotHeal && !e.hotHeal.temp
                )?.source?.participantId ?? null,
            targetId: before.basicInfo.id,
            amount: hot.newHp - before.combatStats.currentHp,
        })
    );
    run.participant = {
        ...before,
        combatStats: {
            ...before.combatStats,
            currentHp: hot.newHp,
            tempHp: hot.newTempHp,
        },
    };
    run.healMessages.push(...hot.healMessages);
}
