import type { Prisma } from '@prisma/client';

import type { ScenarioPage } from '@/types/scenario';
import type { SlideDeck } from '@/types/show';

export type ApplyResult =
    | { ok: true; page: ScenarioPage }
    | { ok: true; deck: SlideDeck }
    | { ok: false; status: 400 | 403 | 404 | 409 | 413; error: string };

export type Tx = Prisma.TransactionClient;
