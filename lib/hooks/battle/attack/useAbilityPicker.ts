'use client';

import { useState } from 'react';

import { useAbilityMapAim } from '@/lib/hooks/battle/attack/useAbilityMapAim';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useUnseenPlace } from '@/lib/hooks/battle/scene/useUnseenPlace';
import { canPay } from '@/lib/utils/battle/economy/access';
import { costOfAbility } from '@/lib/utils/battle/economy/costs';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import { abilityBlock, isFreeAbility } from '@/lib/utils/battle/participant/ability-block';
import {
    abilityMaxTargets,
    toggleAbilityTarget,
} from '@/lib/utils/battle/validation/ability-targets';
import {
    abilityOnMap,
    abilityOptions,
    bonusTargetCandidates,
    bonusTargetSide,
    needsBonusTarget,
} from '@/lib/utils/battle/view';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

type Trigger = 'bonusAction' | 'action';

function targetField(trigger: Trigger, ids: string[]) {
    if (trigger === 'action')
        return ids.length > 0 ? { targetParticipantIds: ids } : {};

    if (ids.length > 1) return { targetParticipantIds: ids };

    return ids[0] ? { targetParticipantId: ids[0] } : {};
}

function costGone(
    participant: BattleParticipant,
    trigger: 'action' | 'bonusAction',
    options: ReturnType<typeof abilityOptions>,
    rules: Ruleset
): boolean {
    const unaffordable = (cost: ActionCost) =>
        !canPay(participant, cost, rules);

    const priced = options.filter((o) => !isFreeAbility(o.ability));

    return priced.length
        ? priced.every((o) => unaffordable(costOfAbility(o.ability)))
        : unaffordable({
              kind: trigger === 'action' ? 'main' : 'minor',
              use: 'ability',
          });
}

export function useAbilityPicker(
    participant: BattleParticipant,
    trigger: Trigger,
    done: { onOpenChange: (open: boolean) => void; onDone: () => void }
) {
    const {
        roster: { allies, enemies },
        battle,
    } = useBattleSceneData();

    const unseenPlace = useUnseenPlace(participant);

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const [ability, setAbility] = useState<ResolvedAbility | null>(null);

    const [picked, setPicked] = useState<string[]>([]);

    const reset = () => {
        setAbility(null);
        setPicked([]);
    };

    const fire = async (
        a: ResolvedAbility,
        targetIds: string[] = [],
        targetCell?: GridPoint
    ) => {
        const body = {
            participantId: participant.basicInfo.id,
            abilityKey: a.key,
            ...(targetCell && { targetCell }),
            ...targetField(trigger, targetIds),
        };

        try {
            if (trigger === 'action')
                await actions.abilityAction.mutateAsync(body);
            else await actions.bonusAction.mutateAsync(body);
        } catch {
            return;
        }

        reset();
        done.onOpenChange(false);
        done.onDone();
    };

    const mapAim = useAbilityMapAim(
        participant,
        (a, cell) => void fire(a, [], cell)
    );

    const onMap = abilityOnMap(battle.map, participant);

    const pick = (a: ResolvedAbility) => {
        if (a.aim && onMap) {
            mapAim.start(a);
            done.onOpenChange(false);
        } else if (needsBonusTarget(a, onMap)) setAbility(a);
        else void fire(a);
    };

    const max = ability ? abilityMaxTargets(ability) : 1;

    const aiming = {
        ability,
        side: ability ? bonusTargetSide(ability) : null,
        max,
        candidates: ability
            ? bonusTargetCandidates(
                  ability,
                  allies,
                  enemies,
                  participant,
                  battle.map
              )
            : [],
        unseenPlace,
        picked,
        choose: (id: string) => {
            const target = battle.initiativeOrder.find(
                (p) => p.basicInfo.id === id
            );

            if (!ability || (target && unseenPlace(target))) return;

            if (max === 1) void fire(ability, [id]);
            else setPicked(toggleAbilityTarget(picked, id, max));
        },
        confirm: () => ability && void fire(ability, picked),
    };

    const blockedNow = (a: ResolvedAbility) =>
        !!abilityBlock(participant, a, battle.currentRound, battle.rules);

    const options = abilityOptions(
        participant,
        trigger,
        battle.currentRound
    );

    return {
        /** the turn's cost this dialog spends is gone: only a free ability is left */
        spent: costGone(participant, trigger, options, battle.rules),
        abilities: options.map((option) => ({
            ...option,
            blocked: blockedNow(option.ability),
        })),
        isPending:
            pending.has('bonusAction') || pending.has('abilityAction'),
        aiming,
        mapAim,
        pick,
        reset,
    };
}
