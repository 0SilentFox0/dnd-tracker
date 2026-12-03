import type { FieldMeta } from './fields';
import { conditionKeysAll, conditionKeySegment } from './labels';

import { AttackType } from '@/lib/constants/battle';
import { LIGHT_LEVELS } from '@/lib/constants/battle-light';
import { MONSTER_SIZES } from '@/lib/constants/monster';
import {
    eventActorId,
    eventAttackKind,
    eventTargetIds,
} from '@/lib/utils/abilities/engine/core/events';
import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    countMarks,
    markKey,
} from '@/lib/utils/abilities/engine/effects/marks';
import {
    type AnyConditionKey,
    type Condition,
    type ConditionSubject,
} from '@/lib/utils/abilities/schema';
import { TERRAIN_CONDITION_KINDS } from '@/lib/utils/abilities/schema/kinds';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { armorWornMatches } from '@/lib/utils/artifacts/worn-armor';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isAdjacent } from '@/lib/utils/battle/grid/occupancy';
import {
    participantSize,
    sizeWithin,
} from '@/lib/utils/battle/participant/size';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { hpRatio } from '@/lib/utils/battle/view/health';
import { lightAt, type LightEmitter } from '@/lib/utils/battle/vision/light';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface ConditionContext {
    owner: BattleParticipant;
    event: AbilityEvent | null;
    participants: BattleParticipant[];
    sourceId?: string;
    /** Inject `adjacencyOf(map)`: grid/edges imports the ability engine, so conditions cannot import it back. */
    adjacent?: (a: BattleParticipant, b: BattleParticipant) => boolean;
    rules?: Pick<Ruleset, 'system'>;
    map?: BattleMapConfig | null;
    /** Light sources for `inLight`; collected by the caller (conditions cannot import the ability engine). */
    emitters?: LightEmitter[];
    /** Save of the current target in this cast or zone tick; absent outside a save */
    save?: { success: boolean; margin: number };
}

const WHO: FieldMeta = {
    name: 'who',
    input: 'select',
    options: [
        { value: 'self' },
        { value: 'eventTarget' },
        { value: 'eventActor' },
        { value: 'anyAlly' },
        { value: 'anyEnemy' },
    ],
};

const SIZE_OPTIONS = MONSTER_SIZES.map((value) => ({ value }));

export const CONDITION_REGISTRY: Record<
    Condition['type'],
    { fields: readonly FieldMeta[] }
> = {
    hpBelow: { fields: [WHO, { name: 'percent', input: 'number' }] },
    hpAbove: { fields: [WHO, { name: 'percent', input: 'number' }] },
    hpAtMost: { fields: [WHO, { name: 'amount', input: 'number' }] },
    attackKind: {
        fields: [
            {
                name: 'kind',
                input: 'select',
                options: [
                    { value: AttackType.MELEE },
                    { value: AttackType.RANGED },
                    { value: 'magic' },
                ],
            },
        ],
    },
    targetHasCondition: { fields: [{ name: 'condition', input: 'text' }] },
    targetCreatureType: { fields: [{ name: 'types', input: 'strings' }] },
    targetRace: { fields: [{ name: 'races', input: 'strings' }] },
    weaponTrait: { fields: [{ name: 'traits', input: 'strings' }] },
    targetSize: {
        fields: [
            WHO,
            { name: 'min', input: 'select', optional: true, options: SIZE_OPTIONS },
            { name: 'max', input: 'select', optional: true, options: SIZE_OPTIONS },
        ],
    },
    targetHasTag: { fields: [WHO, { name: 'tags', input: 'strings' }] },
    saveResult: {
        fields: [
            {
                name: 'result',
                input: 'select',
                options: [{ value: 'fail' }, { value: 'success' }],
            },
            { name: 'byAtLeast', input: 'number', optional: true },
        ],
    },
    onTerrain: {
        fields: [
            WHO,
            {
                name: 'kind',
                input: 'select',
                options: TERRAIN_CONDITION_KINDS.map((value) => ({ value })),
            },
        ],
    },
    inLight: {
        fields: [
            WHO,
            {
                name: 'level',
                input: 'select',
                options: LIGHT_LEVELS.map((value) => ({ value })),
            },
        ],
    },
    targetDead: { fields: [] },
    actorIsEnemy: { fields: [] },
    hasMark: {
        fields: [
            WHO,
            { name: 'markId', input: 'text' },
            { name: 'bySelf', input: 'toggle', optional: true },
        ],
    },
    armorWorn: {
        fields: [
            {
                name: 'categories',
                input: 'multiselect',
                options: [
                    { value: 'none' },
                    { value: 'light' },
                    { value: 'medium' },
                    { value: 'heavy' },
                ],
            },
            {
                name: 'shield',
                input: 'select',
                optional: true,
                options: [{ value: 'with' }, { value: 'without' }],
            },
        ],
    },
    attackRollMode: {
        fields: [
            {
                name: 'mode',
                input: 'select',
                options: [
                    { value: 'advantage' },
                    { value: 'disadvantage' },
                    { value: 'normal' },
                ],
            },
        ],
    },
    allyAdjacent: { fields: [] },
    notMoved: { fields: [] },
    withThisItem: { fields: [] },
    critical: { fields: [] },
    not: { fields: [{ name: 'condition', input: 'effects' }] },
    all: { fields: [{ name: 'conditions', input: 'effects' }] },
    any: { fields: [{ name: 'conditions', input: 'effects' }] },
};

const listParam = (items: readonly string[]) => items.join(', ');

export function describeCondition(c: Condition): Segment[] {
    const who = (w: ConditionSubject) => seg(`summary.conditions.who.${w}`);

    switch (c.type) {
        case 'hpBelow':
        case 'hpAbove':
            return [
                seg(`summary.conditions.${c.type}`, {
                    who: who(c.who),
                    percent: c.percent,
                }),
            ];
        case 'hpAtMost':
            return [
                seg('summary.conditions.hpAtMost', {
                    who: who(c.who),
                    amount: c.amount,
                }),
            ];
        case 'attackKind':
            return [
                seg('summary.conditions.attackKind', {
                    kind: seg(`summary.conditions.attackKinds.${c.kind}`),
                }),
            ];
        case 'targetHasCondition':
            return [
                seg('summary.conditions.targetHasCondition', {
                    condition: (
                        conditionKeysAll() as readonly string[]
                    ).includes(c.condition)
                        ? conditionKeySegment(c.condition as AnyConditionKey)
                        : c.condition,
                }),
            ];
        case 'targetCreatureType':
            return [
                seg('summary.conditions.targetCreatureType', {
                    types: listParam(c.types),
                }),
            ];
        case 'weaponTrait':
            return [
                seg('summary.conditions.weaponTrait', {
                    traits: listParam(c.traits),
                }),
            ];
        case 'targetRace':
            return [
                seg('summary.conditions.targetRace', {
                    races: listParam(c.races),
                }),
            ];
        case 'targetSize':
            return [
                seg('summary.conditions.targetSize', {
                    who: who(c.who),
                    min: c.min ? seg(`summary.conditions.sizes.${c.min}`) : '',
                    max: c.max ? seg(`summary.conditions.sizes.${c.max}`) : '',
                    bounds: c.min && c.max ? 'both' : c.min ? 'min' : 'max',
                }),
            ];
        case 'targetHasTag':
            return [
                seg('summary.conditions.targetHasTag', {
                    who: who(c.who),
                    tags: listParam(c.tags),
                }),
            ];
        case 'saveResult':
            return [
                seg('summary.conditions.saveResult', {
                    result: c.result,
                    byAtLeast: c.byAtLeast ?? 0,
                }),
            ];
        case 'onTerrain':
            return [
                seg('summary.conditions.onTerrain', {
                    who: who(c.who),
                    kind: seg(`summary.conditions.terrainKinds.${c.kind}`),
                }),
            ];
        case 'inLight':
            return [
                seg('summary.conditions.inLight', {
                    who: who(c.who),
                    level: seg(`summary.conditions.lightLevels.${c.level}`),
                }),
            ];
        case 'hasMark':
            return [
                seg('summary.conditions.hasMark', {
                    who: who(c.who),
                    markId: c.markId,
                    bySelf: c.bySelf ? 'yes' : 'no',
                }),
            ];
        case 'armorWorn':
            return [
                seg('summary.conditions.armorWorn', {
                    categories: {
                        join: ', ',
                        items: c.categories.map((k) =>
                            seg(`summary.conditions.armorKinds.${k}`)
                        ),
                    },
                    shield: c.shield ?? 'any',
                }),
            ];
        case 'attackRollMode':
            return [
                seg('summary.conditions.attackRollMode', {
                    mode: seg(`summary.conditions.rollModes.${c.mode}`),
                }),
            ];
        case 'not':
            return [
                seg('summary.conditions.not', {
                    condition: describeCondition(c.condition),
                }),
            ];
        case 'all':
        case 'any':
            return [
                seg(`summary.conditions.${c.type}`, {
                    items: c.conditions.flatMap(describeCondition),
                }),
            ];
        default:
            return [seg(`summary.conditions.${c.type}`)];
    }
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

function eventRollModeOf(
    e: AbilityEvent | null
): 'advantage' | 'disadvantage' | 'normal' | null {
    if (!e || (e.type !== 'attack' && e.type !== 'hit')) return null;

    return e.rollMode ?? 'normal';
}

function hitTraitsOf(e: AbilityEvent | null): readonly string[] {
    return e?.type === 'hit' ? (e.attackTraits ?? []) : [];
}

function allyNextToTarget({
    owner,
    event,
    participants,
    adjacent = (a, b) => isAdjacent(a, b, 'square'), // no map injected: square fallback
}: ConditionContext): boolean {
    const target = event
        ? eventTargetIds(event)
              .map((id) => findParticipant(participants, id))
              .find((p) => !!p)
        : undefined;

    if (!target) return false;

    return participants.some(
        (p) =>
            p.basicInfo.id !== owner.basicInfo.id &&
            p.basicInfo.side === owner.basicInfo.side &&
            isActive(p) &&
            adjacent(p, target)
    );
}

export function evaluateCondition(
    c: Condition,
    ctx: ConditionContext
): boolean {
    switch (c.type) {
        case 'hpBelow':
            return subjects(c.who, ctx).some((p) => hpPercent(p) <= c.percent);
        case 'hpAbove':
            return subjects(c.who, ctx).some((p) => hpPercent(p) >= c.percent);
        case 'hpAtMost':
            return subjects(c.who, ctx).some(
                (p) => p.combatStats.currentHp <= c.amount
            );
        case 'attackKind':
            return eventAttackKind(ctx.event) === c.kind;
        case 'targetHasCondition':
            return subjects('eventTarget', ctx).some(
                (p) => findEffectMarker(p, c.condition) !== undefined
            );
        case 'targetCreatureType':
            return subjects('eventTarget', ctx).some(
                (p) =>
                    !!p.abilities.creatureType &&
                    c.types.some(
                        (type) =>
                            type.trim().toLowerCase() ===
                            p.abilities.creatureType?.trim().toLowerCase()
                    )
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

            if (c.result === 'fail')
                return !s.success && -s.margin >= (c.byAtLeast ?? 1);

            return s.success && s.margin >= (c.byAtLeast ?? 0);
        }
        case 'onTerrain': {
            const terrain = ctx.map?.terrain;

            if (!terrain) return false;

            const grid = gridOf(ctx.map);

            return subjects(c.who, ctx).some((p) =>
                cellsOf(p, grid).some(
                    (cell) => terrain[cellKey(cell)]?.kind === c.kind
                )
            );
        }
        case 'inLight': {
            const map = ctx.map;

            if (!map) return false;

            const grid = gridOf(map);

            const feet = ctx.rules ? cellFeetOf(ctx.rules) : undefined;

            return subjects(c.who, ctx).some((p) =>
                cellsOf(p, grid).some(
                    (cell) =>
                        lightAt(map, ctx.emitters ?? [], cellKey(cell), feet)
                            .level === c.level
                )
            );
        }
        case 'weaponTrait':
            return hitTraitsOf(ctx.event).some((t) => c.traits.includes(t));
        case 'targetDead':
            return subjects('eventTarget', ctx).some((p) => !isActive(p));
        case 'actorIsEnemy':
            return subjects('eventActor', ctx).some(
                (p) => p.basicInfo.side !== ctx.owner.basicInfo.side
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
        case 'withThisItem': {
            const e = ctx.event;

            return (
                !!ctx.sourceId &&
                !!e &&
                (e.type === 'attack' || e.type === 'hit') &&
                e.actorId === ctx.owner.basicInfo.id &&
                e.attackSourceId === ctx.sourceId
            );
        }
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

export function conditionReadsSave(c: Condition): boolean {
    switch (c.type) {
        case 'saveResult':
            return true;
        case 'not':
            return conditionReadsSave(c.condition);
        case 'all':
        case 'any':
            return c.conditions.some(conditionReadsSave);
        default:
            return false;
    }
}

export function conditionRequiresDeadTarget(c?: Condition): boolean {
    if (!c) return false;

    if (c.type === 'targetDead') return true;

    if (c.type === 'all') return c.conditions.some(conditionRequiresDeadTarget);

    return c.type === 'any' && c.conditions.every(conditionRequiresDeadTarget);
}

export function conditionRequiresStill(c?: Condition): boolean {
    if (!c) return false;

    if (c.type === 'notMoved') return true;

    return c.type === 'all' && c.conditions.some(conditionRequiresStill);
}

export function hasCreatureTypeCondition(c: Condition | undefined): boolean {
    if (!c) return false;

    if (c.type === 'targetCreatureType') return true;

    if (c.type === 'not') return hasCreatureTypeCondition(c.condition);

    return (
        (c.type === 'all' || c.type === 'any') &&
        c.conditions.some(hasCreatureTypeCondition)
    );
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
