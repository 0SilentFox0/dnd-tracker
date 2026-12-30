import { allyNextToTarget } from './ally-next-to-target';
import { hasConditionFrom } from './condition-target';

import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    eventActorId,
    eventAttackKind,
    eventTargetIds,
} from '@/lib/utils/abilities/engine/core/run/events';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/reading';
import {
    countMarks,
    markKey,
} from '@/lib/utils/abilities/engine/effects/marks';
import type { Condition, ConditionSubject } from '@/lib/utils/abilities/schema';
import { armorWornMatches } from '@/lib/utils/artifacts/worn-armor';
import type { Degree } from '@/lib/utils/battle/common/degree';
import { turnUntouched } from '@/lib/utils/battle/economy/of';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import {
    creatureTypeIn,
    creatureTypeOf,
} from '@/lib/utils/battle/participant/creature-type';
import {
    participantSize,
    sizeWithin,
} from '@/lib/utils/battle/participant/size';
import { actsOnItsOwn, losesTurn } from '@/lib/utils/battle/turn/free-turn';
import { hpRatio } from '@/lib/utils/battle/view/health';
import { lightAt, type LightSource } from '@/lib/utils/battle/vision/light';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface ConditionContext {
    owner: BattleParticipant;
    event: AbilityEvent | null;
    participants: BattleParticipant[];
    sourceId?: string;
    /** Scale flags are being collected: a scale reads without them */
    ownScales?: true;
    /** Who granted the evaluated ability to its owner; read by `actorIsGrantSource` */
    grantSourceId?: string;
    /** Inject `adjacencyOf(map)`: grid/edges imports the ability engine, so conditions cannot import it back. */
    adjacent?: (a: BattleParticipant, b: BattleParticipant) => boolean;
    rules?: Pick<Ruleset, 'system'>;
    map?: BattleMapConfig | null;
    /** Light sources for `inLight`; collected by the caller (conditions cannot import the ability engine). */
    emitters?: LightSource[];
    /** Save of the current target in this cast or zone tick; absent outside a save */
    save?: { success: boolean; margin: number; degree?: Degree };
}

function subjects(
    who: ConditionSubject,
    ctx: ConditionContext
): BattleParticipant[] {
    const { owner, event, participants: ps } = ctx;

    const byIds = (ids: string[]) =>
        ids
            .map((i) => findParticipant(ps, i))
            .filter((p): p is BattleParticipant => !!p);

    switch (who) {
        case 'self':
            return [owner];
        case 'eventTarget':
            return event ? byIds(eventTargetIds(event)) : [];
        case 'eventActor': {
            const actor = event ? eventActorId(event) : null;

            return actor ? byIds([actor]) : [];
        }
        case 'anyAlly':
            return ps.filter(
                (p) =>
                    isActive(p) &&
                    p.basicInfo.side === owner.basicInfo.side &&
                    p.basicInfo.id !== owner.basicInfo.id
            );
        case 'anyEnemy':
            return ps.filter(
                (p) => isActive(p) && p.basicInfo.side !== owner.basicInfo.side
            );
    }
}

const hpPercent = (p: BattleParticipant) => hpRatio(p) * 100;

/** A condition on who was hit reads the HP it had before the hit */
function hpSubjects(
    who: ConditionSubject,
    ctx: ConditionContext
): BattleParticipant[] {
    const list = subjects(who, ctx);

    const { event } = ctx;

    if (who !== 'eventTarget' || event?.type !== 'hit') return list;

    const currentHp = event.targetHpBefore;

    return currentHp === undefined
        ? list
        : list.map((p) => ({
              ...p,
              combatStats: { ...p.combatStats, currentHp },
          }));
}

function eventRollModeOf(
    e: AbilityEvent | null
): 'advantage' | 'disadvantage' | 'normal' | null {
    if (!e || (e.type !== 'attack' && e.type !== 'hit')) return null;

    return e.rollMode ?? 'normal';
}

function hitTraitsOf(e: AbilityEvent | null): readonly string[] {
    return e?.type === 'hit' ? (e.attackTraits ?? []) : [];
}

type ConditionOf<T extends Condition['type']> = Extract<Condition, { type: T }>;

function onTerrain(c: ConditionOf<'onTerrain'>, ctx: ConditionContext) {
    const terrain = ctx.map?.terrain;

    if (!terrain) return false;

    const grid = gridOf(ctx.map);

    return subjects(c.who, ctx).some((p) =>
        cellsOf(p, grid).some((cell) => terrain[cellKey(cell)]?.kind === c.kind)
    );
}

function inLight(c: ConditionOf<'inLight'>, ctx: ConditionContext) {
    const map = ctx.map;

    if (!map || !ctx.rules) return false;

    const grid = gridOf(map);

    const feet = cellFeetOf(ctx.rules);

    return subjects(c.who, ctx).some((p) =>
        cellsOf(p, grid).some(
            (cell) =>
                lightAt(map, ctx.emitters ?? [], cellKey(cell), feet).level ===
                c.level
        )
    );
}

function attacksWithSource({ event: e, owner, sourceId }: ConditionContext) {
    return (
        !!sourceId &&
        !!e &&
        (e.type === 'attack' || e.type === 'hit') &&
        e.actorId === owner.basicInfo.id &&
        e.attackSourceId === sourceId
    );
}

const hasFreeTurn = (
    p: BattleParticipant,
    rules: ConditionContext['rules'],
    unspent?: true
): boolean =>
    !losesTurn(p) &&
    !actsOnItsOwn(p) &&
    !(unspent && !turnUntouched(p, rules));

export function evaluateCondition(
    c: Condition,
    ctx: ConditionContext
): boolean {
    switch (c.type) {
        case 'hpBelow':
            return hpSubjects(c.who, ctx).some(
                (p) => hpPercent(p) <= c.percent
            );
        case 'hpAbove':
            return hpSubjects(c.who, ctx).some(
                (p) => hpPercent(p) >= c.percent
            );
        case 'hpAtMost':
            return hpSubjects(c.who, ctx).some(
                (p) => p.combatStats.currentHp <= c.amount
            );
        case 'attackKind':
            return eventAttackKind(ctx.event) === c.kind;
        case 'targetHasCondition':
            return subjects('eventTarget', ctx).some((p) =>
                hasConditionFrom(p, c, ctx.owner.basicInfo.id)
            );
        case 'targetCreatureType':
            return subjects(c.who ?? 'eventTarget', ctx).some((p) =>
                creatureTypeIn(c.types, creatureTypeOf(p))
            );
        case 'targetRace':
            return subjects('eventTarget', ctx).some((p) =>
                c.races.some(
                    (r) =>
                        r.trim().toLowerCase() ===
                        p.abilities.race.trim().toLowerCase()
                )
            );
        case 'targetSize':
            return subjects(c.who, ctx).some((p) =>
                sizeWithin(participantSize(p, ctx.rules), c)
            );
        case 'targetHasTag': {
            const has = ctx.rules && ruleSystemOf(ctx.rules).magic.targetHasTag;

            return (
                !!has &&
                subjects(c.who, ctx).some((p) => c.tags.some((t) => has(p, t)))
            );
        }
        case 'saveResult': {
            const s = ctx.save;

            if (!s) return false;

            if (c.degree !== undefined && s.degree !== c.degree) return false;

            if (c.result === 'fail')
                return !s.success && -s.margin >= (c.byAtLeast ?? 1);

            return s.success && s.margin >= (c.byAtLeast ?? 0);
        }
        case 'onTerrain':
            return onTerrain(c, ctx);
        case 'inLight':
            return inLight(c, ctx);
        case 'weaponTrait':
            return hitTraitsOf(ctx.event).some((t) => c.traits.includes(t));
        case 'targetDead':
            return subjects('eventTarget', ctx).some((p) => !isActive(p));
        case 'actorIsEnemy':
            return subjects('eventActor', ctx).some(
                (p) => p.basicInfo.side !== ctx.owner.basicInfo.side
            );
        case 'actorIsGrantSource':
            return subjects('eventActor', ctx).some(
                (p) => p.basicInfo.id === ctx.grantSourceId
            );
        case 'hasMark':
            return subjects(c.who, ctx).some((p) =>
                c.bySelf
                    ? countMarks(p, c.markId, ctx.owner.basicInfo.id) > 0
                    : p.battleData.activeEffects.some(
                          (e) => e.abilityKey === markKey(c.markId)
                      )
            );
        case 'armorWorn':
            return armorWornMatches(ctx.owner, c);
        case 'attackRollMode':
            return eventRollModeOf(ctx.event) === c.mode;
        case 'allyAdjacent':
            return allyNextToTarget(ctx);
        case 'notMoved':
            return !ctx.owner.battleData.movementUsed;
        case 'withThisItem':
            return attacksWithSource(ctx);
        case 'scaleAtLeast':
            return subjects(c.who, ctx).some(
                (p) =>
                    scaleValue(
                        p,
                        c.scale,
                        ctx.participants,
                        ctx.ownScales && { own: true }
                    ).value >= c.value
            );
        case 'freeTurn':
            return hasFreeTurn(ctx.owner, ctx.rules, c.unspent);
        case 'critical':
            return ctx.event?.type === 'hit' && !!ctx.event.crit;
        case 'not':
            return !evaluateCondition(c.condition, ctx);
        case 'all':
            return c.conditions.every((x) => evaluateCondition(x, ctx));
        case 'any':
            return c.conditions.some((x) => evaluateCondition(x, ctx));
    }
}

export function conditionEventForTarget(
    event: AbilityEvent,
    targetId: string
): AbilityEvent {
    if ('targetIds' in event) return { ...event, targetIds: [targetId] };

    if ('targetId' in event) return { ...event, targetId };

    return {
        type: 'spellCast',
        phase: 'after',
        actorId: eventActorId(event) ?? '',
        targetIds: [targetId],
    };
}
