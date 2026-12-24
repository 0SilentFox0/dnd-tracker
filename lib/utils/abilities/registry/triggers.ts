import { SYSTEM_TRIGGER_ROWS } from './system-trigger-rows';
import {
    type TriggerDefinition,
    type TriggerGroup,
} from './trigger-kit';
import { CORE_TRIGGER_ROWS } from './trigger-rows';

import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import type { Trigger, TriggerEvent } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const TRIGGER_GROUPS: readonly TriggerGroup[] = [
    'always',
    'boundaries',
    'myTurn',
    'incoming',
    'outgoing',
    'other',
];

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
    ...(triggerDefinition(trigger.event)?.describe?.(trigger) ?? []),
];

export function triggerMatches(
    trigger: Trigger,
    event: AbilityEvent,
    owner: BattleParticipant,
    ps: BattleParticipant[]
): boolean {
    return (
        triggerDefinition(trigger.event)?.matches(
            trigger,
            event,
            owner,
            ps
        ) ?? false
    );
}

