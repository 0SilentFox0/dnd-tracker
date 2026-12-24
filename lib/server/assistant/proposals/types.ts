import type { Prisma } from '@prisma/client';

import type { OpsFailure } from '@/lib/server/scenario/apply-ops';
import type { ScenarioPage } from '@/types/scenario';
import type { SlideDeck } from '@/types/show';

export type ApplyFailure = OpsFailure;

export type ApplyResult =
    | { ok: true; page: ScenarioPage }
    | { ok: true; deck: SlideDeck }
    | Omit<ApplyFailure, 'closes'>;

export type Tx = Prisma.TransactionClient;
