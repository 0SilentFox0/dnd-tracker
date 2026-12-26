import type {
    GoalAuthorValue,
    GoalKind,
    GoalStatus,
} from '@/lib/constants/characters';

export type CharacterGoal = {
    id: string;
    text: string;
    title?: string;
    kind?: GoalKind;
    status: GoalStatus;
    author: GoalAuthorValue;
};

export type RestKindValue = 'short' | 'long';

export interface StoredCharacterState {
    resources: CharacterResources | null;
    inspiration: boolean | null;
}

export interface CharacterResources {
    /** Pool values the composition declares live under their own keys; read them through `poolValue` */
    [pool: string]: unknown;
    hp?: number;
    tempHp?: number;
    dead?: boolean;
    slotsSpent?: Record<string, number>;
    hitDiceSpent?: Record<string, number>;
    charges?: Record<
        string,
        {
            used: number;
            rest: RestKindValue | null;
            /** uses restored by a short rest even though `rest` is long */ regain?: number;
        }
    >;
    exhaustion?: number;
    shortRestOpen?: boolean;
    scales?: Record<string, number>;
    /** Prepared spell copies, keyed `<level>:<spellId>` */
    copies?: Record<string, number>;
}
