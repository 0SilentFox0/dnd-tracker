import type { Degree } from '@/lib/utils/battle/common/degree';
import type { QueueEntry } from '@/lib/utils/battle/view/queue';
import type { CounterOutcome } from '@/lib/utils/battle/view/results/counter-outcome';
import type { CritEffectFx } from '@/lib/utils/battle/view/results/crit-outcome';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

export interface StrikeFx {
    targetName: string;
    kind: 'hit' | 'crit' | 'miss';
    damage: number;
    downed: boolean;
    splash?: boolean;
}

export type ResultFx =
    | {
          kind: 'hit' | 'crit';
          targetName: string;
          damage: number;
          downed: boolean;
          d20: number;
          weapon?: string;
          system?: SystemSlot;
          exact?: true;
          retaliation?: CounterOutcome;
          critEffect?: CritEffectFx;
          strikes?: StrikeFx[];
      }
    | {
          kind: 'miss';
          targetName: string;
          d20: number;
          known: string;
          system?: SystemSlot;
          exact?: true;
          retaliation?: CounterOutcome;
          critFail?: CritEffectFx;
          strikes?: StrikeFx[];
      }
    | {
          kind: 'spell';
          spellName: string;
          countered?: true;
          changes: { name: string; change: number }[];
          targetCount: number;
          system?: SystemSlot;
          saves?: { targetId: string; success: boolean; degree?: Degree }[];
      }
    | { kind: 'system'; module: string; data: unknown };

export type ActionResultFx = Exclude<ResultFx, { kind: 'system' }>;

export interface BattleLogState {
    open: boolean;
    focus: number | null;
}

export interface BattleLogPanel extends BattleLogState {
    show(focus?: number | null): void;
    close(): void;
}

export interface BattleSceneTurn {
    current: BattleParticipant | null;
    isMyTurn: boolean;
    queue: QueueEntry[];
}

export interface BattleSceneRoster {
    allies: BattleParticipant[];
    enemies: BattleParticipant[];
    reserve: BattleParticipant[];
    myParticipants: BattleParticipant[];
    hero: BattleParticipant | null;
}

export interface DmControl {
    id: string | null;
    set(id: string | null): void;
}

export interface BattleSceneResult {
    fx: ResultFx | null;
    show(fx: ResultFx | null): void;
}

export type SceneSlotName = 'dock';

export type SceneSlots = Record<SceneSlotName, HTMLElement | null>;

export const EMPTY_SCENE_SLOTS: SceneSlots = {
    dock: null,
};
