import { counterWeapon, type CounterWeaponInput } from './counter-weapon';
import { type EnteredStrike, resolveServerAttack } from './server-attack';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { counterActionType } from '@/lib/utils/battle/action-types';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface CounterStrikeInput extends CounterWeaponInput {
    round: number;
    battleId: string;
    rng: Rng;
    crit?: CritPicker;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    sceneState?: SystemSlot;
    /** Dice rolled by a person instead of the server */
    entered?: EnteredStrike;
}

export interface CounterStrikeResult {
    participants: BattleParticipant[];
    battleAction: BattleAction;
    sceneState?: SystemSlot;
}

export function counterStrike(
    input: CounterStrikeInput
): CounterStrikeResult | null {
    const { participants, attackerId, defenderId, round, battleId, rng } =
        input;

    const weapon = counterWeapon(input);

    if (!weapon) return null;

    const flow: ActionFlow = {
        ps: participants,
        messages: [],
        summons: [],
        ctx: {
            round,
            rng,
            map: input.map,
            rules: input.rules,
            crit: input.crit,
        },
        sceneState: input.sceneState,
    };

    const { battleAction } = resolveServerAttack({
        flow,
        attackerId: defenderId,
        targetId: attackerId,
        attack: weapon.attack,
        currentRound: round,
        battleId,
        rng,
        bonusPercent: weapon.bonusPercent,
        label: input.provoked ? 'opportunity' : counterActionType(),
        entered: input.entered,
    });

    return { participants: flow.ps, battleAction, sceneState: flow.sceneState };
}
