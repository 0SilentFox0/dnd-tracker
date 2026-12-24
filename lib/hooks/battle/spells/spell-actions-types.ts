import type { Dispatch } from 'react';

import type {
    BattleSceneData,
    BattleSceneRun,
} from '@/lib/hooks/battle/types';
import type {
    buildSpellPick,
    SpellFlowAction,
    SpellFlowState,
    spellSourceModel,
} from '@/lib/utils/battle/flows';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/spells';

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
    build(
        s: BookSpell,
        opts?: { castLevel?: number; test?: boolean }
    ): ReturnType<typeof buildSpellPick>;
    inRange(p: BattleParticipant): boolean;
    saveTargetIds: string[];
    bypassCost: boolean;
    dice: { attack?: number; save?: number };
    setFinishLong(value: boolean): void;
    onDone?: () => void;
}
