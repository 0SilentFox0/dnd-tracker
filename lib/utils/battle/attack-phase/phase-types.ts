import type { PhasePlan, PhasePlanInput } from './plan';
import { damageDiceCursor } from './strike-rolls';

import type {
    Rng,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import { activeEffectIds } from '@/lib/utils/battle/attack/consume-effects';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { PendingStrike } from '@/types/battle/checks';

export type AttackPhaseInput = PhasePlanInput & {
    battleId: string;
    rng?: Rng;
    serverRolls?: boolean;
    crit?: CritPicker;
    hitSpells?: ReadonlyMap<string, CastableSpell>;
    sceneState?: SystemSlot;
};

export type AttackPhaseResult = {
    finalInitiativeOrder: BattleParticipant[];
    allBattleActions: BattleAction[];
    summons: SummonRequest[];
    sceneState?: SystemSlot;
};

export interface PhaseCtx {
    input: AttackPhaseInput;
    request: PhasePlan['request'];
    rng: Rng;
    dice: ReturnType<typeof damageDiceCursor>;
    pooled: boolean;
    expanded: boolean;
    effectsBeforeVolley: ReturnType<typeof activeEffectIds>;
}

export interface PhaseState {
    order: BattleParticipant[];
    attacker: BattleParticipant;
    actions: BattleAction[];
    summons: SummonRequest[];
    heldBack: ActiveEffect[];
    /** Strike backs waiting for a person's roll */
    strikes: PendingStrike[];
    sceneState?: SystemSlot;
}
