import type { Dispatch } from 'react';

import type { BattleSceneData } from '@/lib/hooks/battle/types';
import type {
    AttackFlowAction,
    AttackFlowState,
    AttackMode,
    rollOutcomeOf,
} from '@/lib/utils/battle/flows';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

type Scene = Pick<BattleSceneData, 'battle' | 'viewer'>;

type CunningRiderOffer = {
    toggle(current: string[], effect: string): string[];
};

export interface AttackActionsContext {
    attacker: BattleParticipant | null;
    attack: BattleAttack | null;
    pools: { main: BattleAttack[]; off: BattleAttack[] };
    flow: { state: AttackFlowState; dispatch: Dispatch<AttackFlowAction> };
    scene: Scene;
    targets: {
        enemies: BattleParticipant[];
        unreachable: { has(id: string): boolean };
        visible(p: BattleParticipant): boolean;
    };
    cunningOffer: CunningRiderOffer | null | undefined;
    mode: AttackMode;
    attackCtx: Parameters<typeof rollOutcomeOf>[3];
    serverJudged: boolean;
    systemInput: boolean;
    dice: number;
}
