import type { CombatStatusType } from '@/lib/constants/battle';
import type { CreatureSize } from '@/lib/constants/content/monster';
import type {
    ForcedActionKind,
    RestrictedActionKind,
} from '@/lib/utils/abilities/schema';
import type { BattleAttack, BattleParticipantBattleData } from '@/types/battle';
import type { Direction8, GridPoint } from '@/types/battle/grid';

export interface ForcedActionState {
    action: ForcedActionKind;
    sourceId?: string;
    direction?: Direction8;
}

export interface RestrictedActionsState {
    only: RestrictedActionKind[];
    left: number;
}

export interface SummonLife {
    spellId: string;
    expiresRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    casterId?: string;
}

export interface AirborneState {
    landAt?: GridPoint;
    targetId?: string;
    since: number;
    percent: number;
    name: string;
}

export interface LegendaryState {
    actions: number;
    actionsLeft: number;
    resistLeft: number;
    /** Legendary resistances used so far; the lair module restores the pool from it */
    resistSpent?: number;
}

export interface TransformState {
    unitId: string;
    hpMode?: 'pool' | 'tempHp';
    castId: string;
    expiresRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    saved: {
        maxHp: number;
        currentHp: number;
        tempHp: number;
        armorClass: number;
        speed: number;
        gridSize?: number;
        status: CombatStatusType;
        strength: number;
        dexterity: number;
        constitution: number;
        modifiers: {
            strength: number;
            dexterity: number;
            constitution: number;
        };
        attacks: BattleAttack[];
        movement?: BattleParticipantBattleData['movement'];
        creatureType?: string;
        size?: CreatureSize;
    };
}

export interface IngredientStockItem {
    id: string;
    key: string;
    name: string;
    worthGp: number;
    qty: number;
    used: number;
}

export interface IngredientStock {
    items: IngredientStockItem[];
    purseCp: number;
    usedCp: number;
}

/** Spent and granted this turn, by budget id; `uses` counts purchases by action use. Absent: nothing was spent */
export interface ActionBudgetState {
    spent?: Record<string, number>;
    extra?: Record<string, number>;
    uses?: Record<string, number>;
}
