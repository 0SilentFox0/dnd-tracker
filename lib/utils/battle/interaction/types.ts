import { type CellMark } from '@/lib/utils/battle/grid/map/view';
import type { ModeMoveZone, ModeView } from '@/lib/utils/battle/modes/types';
import { type Viewer } from '@/lib/utils/battle/view/redaction/visibility';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapView,
    GridPoint,
    SpellTemplate,
} from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface MapAim {
    template: SpellTemplate;
    casterId: string;
    range?: number;
    aim?: GridPoint;
    onAim(cell: GridPoint): void;
    onHover?(cell: GridPoint | null): void;
}

export interface MapPick {
    casterId: string;
    targets: { id: string; reachable: boolean; filteredOut?: boolean }[];
    selectedIds: string[];
    onPick(id: string): void;
}

export interface MapSceneActor {
    current: BattleParticipant | null;
    viewer: Viewer;
    canAct: boolean;
    isMyTurn: boolean;
    isDM: boolean;
    attackReady: boolean;
}

export interface MapSceneMode {
    placing: boolean;
    placingId: string | null;
    toolActive?: boolean;
    aim?: MapAim | null;
    pick?: MapPick | null;
}

export interface MapSceneInput {
    map: BattleMapConfig;
    rules: Ruleset;
    participants: BattleParticipant[];
    selectedId: string | null;
    actor: MapSceneActor;
    mode: MapSceneMode;
    modeView?: ModeView | null;
}

export type MapClick =
    | { kind: 'none' }
    | { kind: 'move'; participantId: string; to: GridPoint; free: boolean }
    | { kind: 'attack'; targetId: string; attackId?: string }
    | { kind: 'reject'; reason: LogLine }
    | { kind: 'select'; id: string }
    | { kind: 'arm'; id: string }
    | { kind: 'aim'; cell: GridPoint }
    | { kind: 'pick'; id: string };

export interface MapScene {
    participants: BattleParticipant[];
    /** Those whose place the viewer knows: only they may stand in a hint of the pointer */
    seen: BattleParticipant[];
    view: BattleMapView;
    aiming: boolean;
    cellClick(p: GridPoint): MapClick;
    tokenClick(id: string): MapClick;
}

export interface MoveZoneInput {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    seen: BattleParticipant[];
    mover: BattleParticipant;
    view: ModeView | null | undefined;
    dmUserId: string | null;
    rules: Ruleset;
}

export type MoveZone = ModeMoveZone;

export interface SceneState {
    map: BattleMapConfig;
    rules: Ruleset;
    participants: BattleParticipant[];
    seen: BattleParticipant[];
    actor: MapSceneActor;
    placing: boolean;
    placingId: string | null;
    tool: boolean;
    aim: MapAim | null;
    aimCaster: BattleParticipant | undefined;
    pick: MapPick | null;
    canAttack: boolean;
    attacks: BattleParticipant['battleData']['attacks'];
    marks: Map<string, CellMark | number>;
    steps: MoveZone['steps'] | null;
    search: MoveZone['search'] | null;
}
