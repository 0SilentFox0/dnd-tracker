'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { conditionTestOp, fortuneConditionOp } from '@/systems/wfrp/api/battle';
import { fateSpendsOn } from '@/systems/wfrp/rules/combat/fate';
import { conditionRuleOf } from '@/systems/wfrp/rules/conditions/condition-rules';
import { conditionEndPowers } from '@/systems/wfrp/rules/conditions/end-test';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface ConditionTestItem {
    key: string;
    label: LogLine;
    stand: boolean;
    testable: boolean;
    powers: { key: string; source: string }[];
}

export interface ConditionTestPanel {
    items: ConditionTestItem[];
    attempt(key: string, roll?: number, power?: string): void;
    removeWithFortune(key: string): void;
    canRemoveWithFortune: boolean;
    isPending: boolean;
}

/** Null unless the system has conditions, it is the bearer's turn and some condition still allows an end test or a Fortune removal. */
export function useConditionTestPanel(
    hero: BattleParticipant
): ConditionTestPanel | null {
    const { battle, turn } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const conditions = ruleSystemOf(battle.rules).conditions;

    if (!conditions || turn.current?.basicInfo.id !== hero.basicInfo.id)
        return null;

    const tried = wfrpState(hero).conditionTests ?? [];

    const canRemoveWithFortune =
        fateSpendsOn(battle.rules) && (wfrpState(hero).fortune ?? 0) >= 1;

    const items = conditions
        .list(hero)
        .flatMap(({ key }): ConditionTestItem[] => {
            const info = conditions.catalog.find((c) => c.key === key);

            const ruleTest = conditionRuleOf(hero, key)?.endTest;

            const testable =
                (!!info?.endTest || !!ruleTest) && !tried.includes(key);

            if (!info || (!testable && !canRemoveWithFortune)) return [];

            return [
                {
                    key,
                    label: dynamicTextRef(info.label),
                    stand: info.endTest === 'stand' && !ruleTest,
                    testable,
                    powers: testable
                        ? conditionEndPowers(hero, key).map(
                              ({ key: id, source }) => ({
                                  key: id,
                                  source,
                              })
                          )
                        : [],
                },
            ];
        });

    if (items.length === 0) return null;

    return {
        items,
        attempt: (key, roll, power) =>
            actions.system.mutate(
                conditionTestOp({
                    participantId: hero.basicInfo.id,
                    condition: key,
                    ...(roll === undefined ? { serverRoll: true } : { roll }),
                    ...(power ? { power } : {}),
                })
            ),
        removeWithFortune: (key) =>
            actions.system.mutate(fortuneConditionOp(hero.basicInfo.id, key)),
        canRemoveWithFortune,
        isPending:
            isSystemActionPending(status, 'condition-test') ||
            isSystemActionPending(status, 'fortune-condition'),
    };
}
