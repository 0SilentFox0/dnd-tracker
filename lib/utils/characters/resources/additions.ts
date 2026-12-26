import { compactResources } from './hp';

import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    AdditionState,
    PersistAddition,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

type Records = Record<string, unknown>;

export interface SettledAdditions {
    resources: CharacterResources;
    /** By part key; absent when no part has anything to remember */
    records?: Records;
}

const additionsOf = (rules: Ruleset): readonly PersistAddition[] =>
    ruleSystemOf(rules).participant?.persistAdded ?? [];

export const hasAdditions = (rules: Ruleset): boolean =>
    additionsOf(rules).length > 0;

function settle(
    rules: Ruleset,
    from: SettledAdditions,
    step: (part: PersistAddition, state: AdditionState) => AdditionState
): SettledAdditions {
    let { resources } = from;

    const records = { ...from.records };

    for (const part of additionsOf(rules)) {
        const next = step(part, { resources, record: records[part.key] });

        resources = next.resources;

        if (next.record === undefined) delete records[part.key];
        else records[part.key] = next.record;
    }

    return {
        resources: compactResources(resources),
        ...(Object.keys(records).length > 0 && { records }),
    };
}

/** Completion: `from.records` is what an undone completion of the same battle left */
export const addBattleGains = (
    from: SettledAdditions,
    participant: BattleParticipant,
    rules: Ruleset
): SettledAdditions =>
    settle(rules, from, (part, state) =>
        part.add({ participant, rules }, state)
    );

export const takeBackGains = (
    from: SettledAdditions,
    rules: Ruleset
): SettledAdditions => settle(rules, from, (part, state) => part.takeBack(state));
