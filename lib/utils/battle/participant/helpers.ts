import { EffectMarker } from '@/lib/constants/battle';
import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { BattleParticipant } from '@/types/battle';

export function getEffectiveArmorClass(
    p: BattleParticipant,
    participants: BattleParticipant[] = [p],
    extra?: StaticEffect[]
): number {
    return statWithModifiers(
        withSelf(participants, p),
        p.basicInfo.id,
        'armor',
        p.combatStats.armorClass ?? 0,
        { extra }
    );
}

function withRestrictedLeft(p: BattleParticipant): BattleParticipant {
    const r = p.battleData.restrictedActions;

    if (!r) return p;

    const available =
        (p.actionFlags.hasUsedAction ? 0 : 1) +
        (p.battleData.pendingExtraActions ?? 0);

    return r.left <= available
        ? p
        : {
              ...p,
              battleData: {
                  ...p.battleData,
                  restrictedActions: { ...r, left: available },
              },
          };
}

function spendMainAction(participant: BattleParticipant): BattleParticipant {
    const pending = participant.battleData.pendingExtraActions ?? 0;

    if (pending > 0) {
        return {
            ...participant,
            battleData: {
                ...participant.battleData,
                pendingExtraActions: pending - 1,
            },
            actionFlags: { ...participant.actionFlags, hasUsedAction: false },
        };
    }

    return {
        ...participant,
        actionFlags: { ...participant.actionFlags, hasUsedAction: true },
    };
}

export function applyMainActionUsed(
    participant: BattleParticipant
): BattleParticipant {
    const spent = withRestrictedLeft(spendMainAction(participant));

    return endOwnActionStates(
        hasEffectMarker(spent, EffectMarker.ACTION_OR_BONUS)
            ? {
                  ...spent,
                  battleData: { ...spent.battleData, pendingExtraActions: 0 },
                  actionFlags: {
                      ...spent.actionFlags,
                      hasUsedBonusAction: true,
                  },
              }
            : spent
    );
}

export function applyBonusActionUsed(
    participant: BattleParticipant
): BattleParticipant {
    const spent = {
        ...participant,
        actionFlags: { ...participant.actionFlags, hasUsedBonusAction: true },
    };

    return endOwnActionStates(
        hasEffectMarker(spent, EffectMarker.ACTION_OR_BONUS)
            ? {
                  ...spent,
                  battleData: { ...spent.battleData, pendingExtraActions: 0 },
                  actionFlags: { ...spent.actionFlags, hasUsedAction: true },
              }
            : spent
    );
}

export function grantExtraActions(
    participant: BattleParticipant,
    n: number
): BattleParticipant {
    if (n <= 0) return participant;

    const used = participant.actionFlags.hasUsedAction;

    const toPool = used ? n - 1 : n;

    return {
        ...participant,
        actionFlags: { ...participant.actionFlags, hasUsedAction: false },
        battleData:
            toPool > 0
                ? {
                      ...participant.battleData,
                      pendingExtraActions:
                          (participant.battleData.pendingExtraActions ?? 0) +
                          toPool,
                  }
                : participant.battleData,
    };
}

export function setExtraActionPool(
    participant: BattleParticipant,
    n: number
): BattleParticipant {
    if ((participant.battleData.pendingExtraActions ?? 0) === n)
        return participant;

    return {
        ...participant,
        battleData: { ...participant.battleData, pendingExtraActions: n },
    };
}

export function actionsPerTurnPool(
    participant: BattleParticipant,
    participants: BattleParticipant[]
): number {
    return Math.max(
        0,
        Math.floor(
            collectModifiers(
                withSelf(participants, participant),
                participant.basicInfo.id,
                { stat: 'actionsPerTurn' }
            ).flat
        )
    );
}
