import {
    choiceNeeded,
    perTargetChoice,
    pickedForTargets,
    selfCentered,
} from './flow-guards';
import type { SpellFlowState } from './flow-types';

import type { SpellCastData } from '@/types/api';

export function spellPayload(s: SpellFlowState): SpellCastData {
    const saves = Object.entries(s.saves).map(([participantId, roll]) => ({
        participantId,
        roll,
    }));

    const attacks = s.pick?.needsAttackRolls
        ? Object.entries(s.attacks)
              .filter(([id]) => s.targetIds.includes(id))
              .map(([participantId, roll]) => ({ participantId, roll }))
        : [];

    return {
        casterId: s.casterId as string,
        spellId: (s.pick?.inline?.spellId ?? s.pick?.spellId) as string,
        targetIds:
            s.pick?.targetMode === 'none'
                ? []
                : s.pick?.chain
                  ? s.targetIds.slice(0, 1)
                  : s.targetIds,
        ...(s.pick?.targetMode === 'template' &&
            !selfCentered(s.pick) &&
            s.aim && { targetCell: s.aim }),
        ...(s.pick?.destination && s.cell && { targetCell: s.cell }),
        ...(s.pick?.passenger &&
            s.passengerId && { passengerId: s.passengerId }),
        diceRolls: s.damage.filter((v): v is number => typeof v === 'number'),
        ...(saves.length > 0 && { saveRolls: saves }),
        ...(attacks.length > 0 && { attackRolls: attacks }),
        ...(s.slotKey && { slotKey: s.slotKey }),
        ...((s.pick?.inline?.grantKey ?? s.grantKey) && {
            grantKey: s.pick?.inline?.grantKey ?? s.grantKey,
        }),
        ...(s.castLevel !== undefined && { castLevel: s.castLevel }),
        ...(s.pick?.inputDice &&
            s.inputCount !== undefined && { inputCount: s.inputCount }),
        ...(s.pick?.options &&
            s.optionIndex !== undefined && { optionIndex: s.optionIndex }),
        ...(choiceNeeded(s) &&
            !perTargetChoice(s) &&
            s.pickedId && { pickedId: s.pickedId }),
        ...(perTargetChoice(s) && { pickedIds: pickedForTargets(s) }),
        ...((s.pick?.castTest || s.pick?.layerRoll) && castTestPayload(s)),
        ...(s.useIngredient && { useIngredient: true as const }),
    };
}

function castTestPayload(
    s: SpellFlowState
): Pick<SpellCastData, 'castRoll' | 'serverRoll' | 'system' | 'secondRoll'> {
    return {
        ...(s.castServer
            ? { serverRoll: true as const }
            : s.castRoll !== undefined && { castRoll: s.castRoll }),
        ...(s.castSystem && { system: s.castSystem }),
        ...(s.castSystem &&
            !s.castServer &&
            s.castSecond !== undefined && { secondRoll: s.castSecond }),
    };
}
