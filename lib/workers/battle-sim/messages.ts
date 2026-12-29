import type {
    SimBattles,
    SimPack,
    SimReport,
} from '@/lib/utils/battle/simulation/types';

export interface SimRequest {
    pack: SimPack;
    seed: number;
}

export type SimReply =
    | { type: 'progress'; done: number; total: number; fresh: SimBattles }
    | { type: 'done'; report: SimReport }
    | { type: 'error'; message: string };
