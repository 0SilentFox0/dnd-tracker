import type { SimPack, SimReport } from '@/lib/utils/battle/simulation/types';

export interface SimRequest {
    pack: SimPack;
    seed: number;
}

export type SimReply =
    | { type: 'progress'; done: number; total: number }
    | { type: 'done'; report: SimReport }
    | { type: 'error'; message: string };
