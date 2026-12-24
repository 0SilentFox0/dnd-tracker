import type { FieldMeta } from './fields';
import { SYSTEM_TRIGGER_ROWS } from './system-trigger-rows';
import {
    ATTACK_KIND,
    id,
    sameSide,
    type TriggerDefinition,
    type TriggerGroup,
} from './trigger-kit';
import { EXTRA_TRIGGER_ROWS } from './triggers-extra';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import type { Trigger, TriggerEvent } from '@/lib/utils/abilities/schema';
import type { SystemTriggerEvent } from '@/lib/utils/abilities/schema/system-triggers';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type { TriggerGroup } from './trigger-kit';

export const TRIGGER_GROUPS: readonly TriggerGroup[] = [
    'always',
    'boundaries',
    'myTurn',
    'incoming',
    'outgoing',
    'other',
];

const PHASE: FieldMeta = {
    name: 'phase',
    input: 'select',
    options: [{ value: 'before' }, { value: 'after' }],
};

const ATTACK_ROLE: FieldMeta = {
    name: 'role',
    input: 'select',
    options: [{ value: 'attacker' }, { value: 'target' }],
};

const SOURCE: FieldMeta = {
    name: 'source',
    input: 'select',
    optional: true,
    options: [{ value: 'weapon' }, { value: 'spell' }, { value: 'any' }],
};

const RESULT: FieldMeta = {
    name: 'result',
    input: 'select',
    options: [{ value: 'success' }, { value: 'fail' }, { value: 'any' }],
};

const sourceMatches = (
    source: 'weapon' | 'spell' | 'any' | undefined,
    fallback: 'weapon' | 'any',
    spellId: string | undefined
) => {
    const s = source ?? fallback;

    return s === 'any' || (s === 'spell') === !!spellId;
};

const CORE_TRIGGER_ROWS: {
    [E in Exclude<TriggerEvent, SystemTriggerEvent>]: TriggerDefinition<E>;
} = {
    ...EXTRA_TRIGGER_ROWS,
    passive: {
        event: 'passive',
        group: 'always',
        fields: [],
        matches: () => false,
    },
    battleStart: {
        event: 'battleStart',
        group: 'boundaries',
        fields: [],
        matches: (_t, e, o) =>
            e.type === 'battleStart' &&
            (!e.newcomerIds || e.newcomerIds.includes(id(o))),
    },
    roundStart: {
        event: 'roundStart',
        group: 'boundaries',
        fields: [],
        matches: (_t, e) => e.type === 'roundStart',
    },
    roundEnd: {
        event: 'roundEnd',
        group: 'boundaries',
        fields: [],
        matches: (_t, e) => e.type === 'roundEnd',
    },
    turnStart: {
        event: 'turnStart',
        group: 'myTurn',
        fields: [],
        matches: (_t, e, o) => e.type === 'turnStart' && e.actorId === id(o),
    },
    turnEnd: {
        event: 'turnEnd',
        group: 'myTurn',
        fields: [],
        matches: (_t, e, o) => e.type === 'turnEnd' && e.actorId === id(o),
    },
    attack: {
        event: 'attack',
        group: 'incoming',
        fields: [PHASE, ATTACK_ROLE, ATTACK_KIND],
        matches: (t, e, o) =>
            e.type === 'attack' &&
            e.phase === t.phase &&
            (!t.attackKind || t.attackKind === e.attackKind) &&
            (t.role === 'attacker' ? e.actorId : e.targetId) === id(o),
    },
    hit: {
        event: 'hit',
        group: 'outgoing',
        fields: [
            ATTACK_ROLE,
            {
                name: 'whose',
                input: 'select',
                optional: true,
                options: [{ value: 'self' }, { value: 'ally' }],
            },
            ATTACK_KIND,
            SOURCE,
        ],
        matches: (t, e, o, ps) => {
            if (
                e.type !== 'hit' ||
                (t.attackKind && t.attackKind !== e.attackKind) ||
                !sourceMatches(t.source, 'weapon', e.spellId)
            )
                return false;

            const subject = t.role === 'attacker' ? e.actorId : e.targetId;

            if (t.whose !== 'ally') return subject === id(o);

            const other = findParticipant(ps, subject);

            return (
                subject !== id(o) &&
                !!other &&
                isActive(other) &&
                sameSide(other, o)
            );
        },
        describe: (t) =>
            t.whose === 'ally' ? [seg('summary.triggers.otherAlly')] : [],
    },
    miss: {
        event: 'miss',
        group: 'outgoing',
        fields: [ATTACK_ROLE, ATTACK_KIND, SOURCE],
        matches: (t, e, o) =>
            e.type === 'miss' &&
            (!t.attackKind || t.attackKind === e.attackKind) &&
            sourceMatches(t.source, 'any', e.spellId) &&
            (t.role === 'attacker' ? e.actorId : e.targetId) === id(o),
    },
    damageTaken: {
        event: 'damageTaken',
        group: 'incoming',
        fields: [
            {
                name: 'role',
                input: 'select',
                options: [{ value: 'target' }, { value: 'source' }],
            },
            { name: 'damageKinds', input: 'strings', optional: true },
            { name: 'minAmount', input: 'number', optional: true },
        ],
        matches: (t, e, o) =>
            e.type === 'damageTaken' &&
            e.amount >= (t.minAmount ?? 1) &&
            (!t.damageKinds ||
                (e.damageTypes ?? [e.damageType]).some(
                    (type) => !!type && t.damageKinds?.includes(type)
                )) &&
            (t.role === 'target' ? e.targetId : e.actorId) === id(o),
        describe: (t) => [
            ...(t.damageKinds
                ? [
                      seg('summary.triggers.damageKinds', {
                          kinds: t.damageKinds.join(', '),
                      }),
                  ]
                : []),
            ...(t.minAmount
                ? [seg('summary.triggers.minAmount', { n: t.minAmount })]
                : []),
        ],
    },
    healed: {
        event: 'healed',
        group: 'incoming',
        fields: [
            {
                name: 'role',
                input: 'select',
                options: [{ value: 'target' }, { value: 'healer' }],
            },
            { name: 'fromSpell', input: 'toggle', optional: true },
        ],
        matches: (t, e, o) =>
            e.type === 'healed' &&
            (!t.fromSpell || !!e.fromSpell) &&
            (t.role === 'target' ? e.targetId : e.actorId) === id(o),
        describe: (t) =>
            t.fromSpell ? [seg('summary.triggers.fromSpell')] : [],
    },
    saveResolved: {
        event: 'saveResolved',
        group: 'incoming',
        fields: [
            RESULT,
            {
                name: 'role',
                input: 'select',
                options: [{ value: 'saver' }, { value: 'caster' }],
            },
            {
                name: 'ability',
                input: 'select',
                optional: true,
                options: ABILITY_KEYS.map((value) => ({ value })),
            },
        ],
        matches: (t, e, o) =>
            e.type === 'saveResolved' &&
            (t.result === 'any' || (t.result === 'success') === e.success) &&
            (!t.ability || t.ability === e.ability) &&
            (t.role === 'saver' ? e.targetId : e.actorId) === id(o),
    },
    moved: {
        event: 'moved',
        group: 'myTurn',
        fields: [
            {
                name: 'cause',
                input: 'select',
                options: [
                    { value: 'voluntary' },
                    { value: 'forced' },
                    { value: 'any' },
                ],
            },
        ],
        matches: (t, e, o) =>
            e.type === 'moved' &&
            e.targetId === id(o) &&
            (t.cause === 'any' || (t.cause === 'forced') === e.forced),
    },
    kill: {
        event: 'kill',
        group: 'outgoing',
        fields: [
            {
                name: 'role',
                input: 'select',
                options: [
                    { value: 'killer' },
                    { value: 'killerSide' },
                    { value: 'victimSide' },
                ],
            },
        ],
        matches: (t, e, o, ps) => {
            if (e.type !== 'kill') return false;

            const killer = e.actorId
                ? findParticipant(ps, e.actorId)
                : undefined;

            const victim = findParticipant(ps, e.targetId);

            const enemyKilled =
                !!killer &&
                !!victim &&
                killer.basicInfo.side !== victim.basicInfo.side;

            if (t.role === 'killer') return enemyKilled && e.actorId === id(o);

            if (t.role === 'killerSide')
                return enemyKilled && sameSide(killer, o);

            return e.targetId !== id(o) && sameSide(victim, o);
        },
    },
    lethalDamage: {
        event: 'lethalDamage',
        group: 'incoming',
        fields: [],
        matches: (_t, e, o) =>
            e.type === 'lethalDamage' && e.targetId === id(o),
    },
    effectExpired: {
        event: 'effectExpired',
        group: 'incoming',
        fields: [],
        matches: (_t, e, o) =>
            e.type === 'effectExpired' && e.actorId === id(o),
    },
    spellCast: {
        event: 'spellCast',
        group: 'outgoing',
        fields: [
            PHASE,
            {
                name: 'role',
                input: 'select',
                options: [{ value: 'caster' }, { value: 'target' }],
            },
            {
                name: 'whose',
                input: 'select',
                optional: true,
                options: [{ value: 'self' }, { value: 'ally' }],
                visibleWhen: (v) => v.role === 'target',
            },
            { name: 'spellIds', input: 'spells', optional: true },
            { name: 'school', input: 'text', optional: true },
            { name: 'spellLevels', input: 'numberList', optional: true },
        ],
        matches: (t, e, o, ps) =>
            e.type === 'spellCast' &&
            e.phase === t.phase &&
            (t.role === 'caster'
                ? e.actorId === id(o)
                : spellTargetMatches(t.whose, e.targetIds, o, ps)) &&
            (!t.spellIds || (!!e.spellId && t.spellIds.includes(e.spellId))) &&
            (!t.school || e.school === t.school) &&
            (!t.spellLevels ||
                (e.level !== undefined && t.spellLevels.includes(e.level))),
        describe: (t) => [
            ...(t.spellIds
                ? [seg('summary.triggers.spellCount', { n: t.spellIds.length })]
                : []),
            ...(t.school
                ? [seg('summary.triggers.school', { school: t.school })]
                : []),
            ...(t.spellLevels
                ? [
                      seg('summary.triggers.spellLevels', {
                          levels: t.spellLevels.join(', '),
                      }),
                  ]
                : []),
        ],
    },
};

function spellTargetMatches(
    whose: 'self' | 'ally' | undefined,
    targetIds: string[],
    owner: BattleParticipant,
    ps: BattleParticipant[]
): boolean {
    if (whose !== 'ally') return targetIds.includes(id(owner));

    return targetIds.some((tid) => {
        const other = findParticipant(ps, tid);

        return (
            tid !== id(owner) &&
            !!other &&
            isActive(other) &&
            sameSide(other, owner)
        );
    });
}

/** A module's event has a row only once its module is installed, so lookups go through `triggerDefinition` */
export const TRIGGER_REGISTRY = { ...CORE_TRIGGER_ROWS } as {
    [E in TriggerEvent]: TriggerDefinition<E>;
};

const TRIGGERS_BY_GROUP = Object.fromEntries(
    TRIGGER_GROUPS.map((g): [TriggerGroup, TriggerEvent[]] => [g, []])
) as Record<TriggerGroup, TriggerEvent[]>;

onAbilityInstall(() => {
    Object.assign(TRIGGER_REGISTRY, SYSTEM_TRIGGER_ROWS);

    for (const group of TRIGGER_GROUPS)
        TRIGGERS_BY_GROUP[group] = Object.values(TRIGGER_REGISTRY)
            .filter((d) => d.group === group)
            .map((d) => d.event);
});

export const triggerDefinition = (
    event: TriggerEvent
): TriggerDefinition<TriggerEvent> | undefined =>
    TRIGGER_REGISTRY[event] as TriggerDefinition<TriggerEvent> | undefined;

/** Events of a group to pick from; `current` stays listed when its module is not installed */
export const triggerOptions = (
    group: TriggerGroup,
    current: TriggerEvent
): TriggerEvent[] =>
    group === 'other' && !triggerDefinition(current)
        ? [...TRIGGERS_BY_GROUP[group], current]
        : TRIGGERS_BY_GROUP[group];

export const describeTrigger = (trigger: Trigger): Segment[] => [
    seg(`triggers.${trigger.event}.label`),
    ...(triggerDefinition(trigger.event)?.describe?.(trigger as never) ?? []),
];

export function triggerMatches(
    trigger: Trigger,
    event: AbilityEvent,
    owner: BattleParticipant,
    ps: BattleParticipant[]
): boolean {
    return (
        triggerDefinition(trigger.event)?.matches(
            trigger as never,
            event,
            owner,
            ps
        ) ?? false
    );
}
