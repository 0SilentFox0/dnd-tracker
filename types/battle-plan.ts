import type { MapMotion, TerrainDamage, WeatherKind } from '@/types/battle-grid';

export type PlanRef = string;

export type Who =
    | { side: 'ally' | 'enemy' }
    | { participantId: PlanRef }
    | 'any';

export type PlanEvent =
    | { type: 'roundStart'; round: number }
    | { type: 'roundEnd'; round: number }
    | { type: 'turnStart'; participantId: PlanRef }
    | { type: 'hpCrossBelow'; who: Who; percent: number }
    | { type: 'down'; who: Who }
    | { type: 'dead'; who: Who }
    | { type: 'aliveAtMost'; side: 'ally' | 'enemy'; count: number };

export type PlanCondition =
    | { type: 'roundAtLeast'; n: number }
    | { type: 'hpBelow' | 'hpAbove'; who: Who; all?: true; percent: number }
    | { type: 'alive'; participantId: PlanRef };

export type PlanAction =
    | { type: 'revealReserve'; participantIds: PlanRef[]; cells?: string[] }
    | { type: 'background'; url: string }
    | { type: 'motion'; motion: MapMotion | null }
    | { type: 'weather'; weather: WeatherKind | null }
    | {
          type: 'terrain';
          cells: string[];
          kind: 'wall' | 'barrier' | 'hazard' | 'difficult';
          label?: string;
          rounds?: number;
          damage?: TerrainDamage;
      }
    | { type: 'audio'; trackId: string | null }
    | { type: 'message'; text: string; audience: 'dm' | 'players' | 'all' };

export interface PlanTrigger {
    id: string;
    label: string;
    mode: 'auto' | 'ask';
    repeat: boolean;
    enabled: boolean;
    when: PlanEvent;
    conditions: PlanCondition[];
    actions: PlanAction[];
}

export interface PendingPlanItem {
    id: string;
    triggerId: string;
    firedAt: { round: number; seq: number };
}

export interface BattlePlan {
    triggers: PlanTrigger[];
    state: { fired: Record<string, number>; pending: PendingPlanItem[] };
}

export const EMPTY_PLAN_STATE: BattlePlan['state'] = {
    fired: {},
    pending: [],
};
