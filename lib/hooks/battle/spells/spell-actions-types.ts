import type { Dispatch } from 'react';

import type { SpellPickBuilder } from '@/lib/hooks/battle/spells/spell-pick-builder';
import type { BattleSceneData, BattleSceneRun } from '@/lib/hooks/battle/types';
import type {
    SpellFlowAction,
    SpellFlowState,
    spellSourceModel,
} from '@/lib/utils/battle/flows';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

type Grants = ReturnType<typeof spellSourceModel>;

export interface SpellBookActionsContext {
    caster: BattleParticipant | null;
    selected: BookSpell | null;
    levels: number[];
    flow: { state: SpellFlowState; dispatch: Dispatch<SpellFlowAction> };
    root: SpellFlowState;
    scene: Pick<BattleSceneData, 'battle' | 'viewer'>;
    ops: BattleSceneRun;
    source: Pick<
        Grants,
        'grantsOf' | 'canSlot' | 'slotChoices' | 'selectedGrant'
    >;
    build: SpellPickBuilder;
    inRange(p: BattleParticipant): boolean;
    saveTargetIds: string[];
    bypassReserve: boolean;
    dice: { attack?: number; save?: number };
    setFinishLong(value: boolean): void;
    /** See useSubmitTicket */
    ticket: () => () => boolean;
    onDone?: () => void;
}
