import type { Segment } from '@/lib/utils/abilities/segments';
import type {
    SkillRadius,
    SpellChain,
} from '@/lib/utils/battle/spell/spell-targeting';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    SpellTargetFilter,
    TransformEffect,
} from '@/lib/utils/spells/model/schema';
import type { GridPoint, SpellTemplate } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type SpellTargetMode = 'none' | 'single' | 'multi' | 'all' | 'template';

/** How far the aim reaches under the declared extension: targets to choose, feet of range and size of the area (both only on a map) */
export interface SpellReach {
    targets: number;
    range?: number;
    size?: number;
}

export interface SpellPick {
    spellId: string;
    level: number;
    targetMode: SpellTargetMode;
    targetSide?: 'ally' | 'enemy' | 'dead';
    maxTargets?: number;
    template?: SpellTemplate;
    range?: number;
    zone?: boolean;
    /** The spell only heals: dying allies are among its targets */
    heals?: boolean;
    skillRadius?: SkillRadius;
    chain?: SpellChain;
    filter?: SpellTargetFilter;
    castLevel?: number;
    options?: Segment[][];
    /** the caster also picks a unit form or a spell from the library */
    choice?:
        | { kind: 'unit'; effect: TransformEffect; onOption?: number }
        | { kind: 'spell'; maxLevel: number; onOption?: number };
    inputDice?: { label: string; max: number; sides: number };
    inline?: { spellId: string; grantKey: string };
    needsSaves: boolean;
    needsAttackRolls?: boolean;
    /** the system rolls a casting test: the rolls step needs a test roll */
    castTest?: boolean;
    /** The player enters the campaign's d20 roll for the spell */
    layerRoll?: boolean;
    /** set with a casting test only: its declared extension moves the reach after the aim */
    reach?: SpellReach;
    diceSlots: number[];
    /** a creature target is moved to a caster-chosen cell (feet = max distance) */
    destination?: { feet: number };
    /** the caster brings one adjacent ally along */
    passenger?: boolean;
}

export interface SlotOption {
    key: string;
    label: LogLine;
    castLevel: number;
    left: number;
    /** Never chosen by default: health beside the main payment */
    explicit?: true;
}

export interface SpellFlowState {
    step:
        | 'closed'
        | 'book'
        | 'spell'
        | 'targets'
        | 'rolls'
        | 'summary'
        | 'submitting'
        | 'result';
    casterId?: string;
    level: number;
    levelPinned?: boolean;
    pick?: SpellPick;
    targetIds: string[];
    aim?: GridPoint;
    cell?: GridPoint;
    passengerId?: string;
    saves: Record<string, number>;
    attacks: Record<string, number>;
    slotKey?: string;
    grantKey?: string;
    castLevel?: number;
    optionIndex?: number;
    pickedId?: string;
    pickedIds?: Record<string, string>;
    inputCount?: number;
    damage: (number | undefined)[];
    /** casting test: manual roll (and the second one some systems ask for) or the server roll */
    castRoll?: number;
    castSecond?: number;
    castServer?: boolean;
    castSystem?: SystemSlot;
    /** the reach the targets were confirmed with */
    aimed?: SpellReach;
    /** the targets step was reopened from the rolls */
    reaiming?: boolean;
    /** optional-ingredient systems: spend an ingredient to cancel a miscast */
    useIngredient?: boolean;
    error?: LogLine;
    waitingCrit?: boolean;
}

export type SpellFlowAction =
    | { type: 'OPEN'; casterId: string; level: number; levels?: number[] }
    | { type: 'SPELLS_LOADED'; levels: number[] }
    | { type: 'SET_LEVEL'; level: number }
    | {
          type: 'PICK';
          pick: SpellPick;
          slotKey?: string;
          grantKey?: string;
          castLevel?: number;
      }
    | { type: 'SET_SLOT'; slotKey: string; pick: SpellPick }
    | {
          type: 'SET_GRANT';
          grantKey: string;
          pick: SpellPick;
          castLevel?: number;
      }
    | { type: 'SET_CAST_LEVEL'; castLevel: number; pick: SpellPick }
    | { type: 'SET_OPTION'; index: number }
    | { type: 'SET_PICKED'; id: string | undefined }
    | { type: 'PICK_FOR'; targetId: string; id: string | undefined }
    | { type: 'SET_INPUT'; count: number }
    | { type: 'SET_ATTACK'; id: string; value: number | undefined }
    | { type: 'TO_TARGETS' }
    | { type: 'TOGGLE_TARGET'; id: string }
    | { type: 'PICK_TARGET'; id: string }
    | { type: 'SET_AIM'; aim: GridPoint; targetIds: string[] }
    | { type: 'SET_CELL'; cell: GridPoint }
    | { type: 'SET_PASSENGER'; id: string | undefined }
    | { type: 'CONFIRM_TARGETS' }
    | { type: 'SET_SAVE'; id: string; value: number | undefined }
    | { type: 'SET_DAMAGE'; index: number; value: number | undefined }
    | { type: 'SET_CAST_ROLL'; roll?: number; second?: number }
    | { type: 'SET_CAST_INGREDIENT'; value: boolean }
    | {
          type: 'SET_CAST_SYSTEM';
          value: SystemSlot | null;
          pick?: SpellPick;
          /** chosen targets the new range does not reach */
          unreached?: string[];
      }
    | { type: 'TO_SUMMARY' }
    | { type: 'BACK' }
    | { type: 'SUBMIT' }
    | { type: 'WAIT_CRIT' }
    | { type: 'SUCCESS' }
    | { type: 'FAIL'; error: LogLine }
    | { type: 'CLOSE' };

export interface SpellWidening {
    badge: LogLine;
    note: LogLine;
}
