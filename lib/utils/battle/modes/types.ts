import type { CellMark, MoveStep, PathSearch } from '@/lib/utils/battle/grid';
import type {
    BattleSceneState,
    NewBattleEvent,
    ScenePatch,
} from '@/lib/utils/battle/store/types';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig, GridKind, GridPoint } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface ModeView {
    cells: ReadonlySet<string> | null;
    visibleIds: ReadonlySet<string>;
    ownIds: ReadonlySet<string>;
    showDormant: boolean;
    dark: boolean;
    markedIds?: ReadonlySet<string>;
}

export interface ModeMoveZone {
    steps: Map<string, MoveStep>;
    marks: Map<string, CellMark | number>;
    search?: PathSearch;
}

/** What a mode makes one player believe about others: the server writes it into everything it sends to that player */
export interface ModeGuise {
    /** Whom the player takes for somebody else */
    ids: ReadonlySet<string>;
    participant(p: BattleParticipant): BattleParticipant;
    effects(list: ActiveEffect[]): ActiveEffect[];
    action(e: BattleAction): BattleAction;
}

export interface ModeAwareOutcome {
    participants: BattleParticipant[];
    events?: NewBattleEvent[];
    scene?: ScenePatch;
}

export interface ModeServerHooks<C> {
    onStart?(args: {
        map: BattleMapConfig;
        config: C;
        order: BattleParticipant[];
    }): { participants: BattleParticipant[]; turnIndex: number };
    afterMutation?<T extends ModeAwareOutcome>(args: {
        map: BattleMapConfig;
        config: C;
        scene: { status: BattleSceneState['status']; round: number };
        result: T;
    }): T;
    afterSettle?<T extends ModeAwareOutcome>(args: {
        map: BattleMapConfig;
        config: C;
        scene: { status: BattleSceneState['status']; round: number };
        result: T;
    }): T;
    blockedText?(config: C): string | null;
    autoSkipText?(config: C): LogLine | null;
    placeAll?(args: {
        map: BattleMapConfig;
        config: C;
        participants: BattleParticipant[];
    }): BattleParticipant[];
    placeOne?(args: {
        map: BattleMapConfig;
        config: C;
        participants: BattleParticipant[];
        mover: BattleParticipant;
        to: GridPoint;
    }): BattleParticipant;
    placeRevived?(args: {
        map: BattleMapConfig;
        config: C;
        participants: BattleParticipant[];
        mover: BattleParticipant;
        from: GridPoint;
    }): GridPoint | null;
    onEnter?(args: {
        config: C;
        participant: BattleParticipant;
    }): BattleParticipant;
    onReset?(config: C): C;
    patchableFields?: readonly string[];
}

interface ModeSightArgs<C> {
    config: C;
    map: BattleMapConfig;
    participants: BattleParticipant[];
    userIds: readonly (string | null)[];
    cellFeet: number;
}

/** What a mode hides it hides twice, the creatures and the cells: one is never given without the other */
type ModeSightHooks<C> =
    | {
          /** Whom the mode shows to none of the players `userIds`: the rule of its client view, the server sends no place of these. */
          unseenIds(args: ModeSightArgs<C>): ReadonlySet<string>;
          /** Whether any of them sees the cell, by the rule of `unseenIds`: what a zone or a hazard has painted out of it is not sent */
          seesCells(args: ModeSightArgs<C>): (cell: string) => boolean;
      }
    | { unseenIds?: never; seesCells?: never };

export type ModeEngineHooks<C> = ModeSightHooks<C> & {
    sees?(args: {
        config: C;
        map: BattleMapConfig;
        viewer: BattleParticipant;
        target: BattleParticipant;
        cellFeet: number;
        participants?: BattleParticipant[];
    }): boolean;
    /** The config as the players `userIds` may know it; every key is always there, or a change of it sends the whole map */
    forPlayer?(args: {
        config: C;
        map: BattleMapConfig;
        participants: BattleParticipant[];
        userIds: readonly (string | null)[];
    }): C;
    guise?(args: {
        config: C;
        participants: BattleParticipant[];
        userId: string;
    }): ModeGuise | null;
    areHostile?(args: {
        config: C;
        map: BattleMapConfig;
        a: BattleParticipant;
        b: BattleParticipant;
    }): boolean | undefined;
    aimHiddenText?(args: {
        config: C;
        map: BattleMapConfig;
        caster: BattleParticipant;
        cell: GridPoint;
    }): LogLine | null;
    targetHiddenText?(args: {
        config: C;
        map: BattleMapConfig;
        caster: BattleParticipant;
        targets: BattleParticipant[];
        cellFeet: number;
        participants?: BattleParticipant[];
    }): LogLine | null;
    meleeBlockedText?(args: {
        config: C;
        map: BattleMapConfig;
        attacker: BattleParticipant;
        target: BattleParticipant;
    }): LogLine | null;
    engages?(args: {
        config: C;
        map: BattleMapConfig;
        attacker: BattleParticipant;
        neighbour: BattleParticipant;
    }): boolean;
    walls?(args: { config: C; map: BattleMapConfig }): readonly string[];
    /** Cells the static lamps reach, where the mode draws their light by a rule of its own */
    litCells?(args: { config: C; map: BattleMapConfig }): ReadonlySet<string>;
    lineBlocked?(args: {
        config: C;
        map: BattleMapConfig;
        line: GridPoint[];
    }): boolean;
    moveZone?(args: {
        config: C;
        map: BattleMapConfig;
        seen: BattleParticipant[];
        mover: BattleParticipant;
        view: ModeView | null;
    }): ModeMoveZone | null;
    /** Movement the mode still allows `mover` this turn, in the mode's own units; absent = the core speed budget applies. */
    movementLeft?(args: { config: C; mover: BattleParticipant }): number;
};

export interface ModeClientHooks<C> {
    deltaOf?(
        before: C | null | undefined,
        after: C | null | undefined
    ): Partial<C> | null | undefined;
    mergeDelta?(cached: C, patch: Partial<C>): C;
    logVisible?(view: ModeView | null | undefined, e: BattleAction): boolean;
    fxVisible?(view: ModeView | null | undefined, e: BattleAction): boolean;
}

export interface MapModeDefinition<C = unknown> {
    key: string;
    grids?: GridKind[];
    configOf(map: BattleMapConfig | null | undefined): C | null;
    withConfig(map: BattleMapConfig, config: C | null): BattleMapConfig;
    emptyConfig?(): C;
    server: ModeServerHooks<C>;
    engine: ModeEngineHooks<C>;
    client: ModeClientHooks<C>;
}
