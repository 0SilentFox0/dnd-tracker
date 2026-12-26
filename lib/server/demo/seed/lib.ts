import type { Prisma } from '@prisma/client';

import type { DemoIds } from './ids';

import type { DemoPack } from '@/lib/schemas/content/demo-pack';

export const json = (value: unknown) => value as Prisma.InputJsonValue;

export type NamedRow = { id: string; name: string; [key: string]: unknown };

/** Id in the demo campaign of an SRD row, by its table and name */
export type SrdIdOf = (table: string, name: string) => string;

export type SeedCtx = {
    campaignId: string;
    userId: string;
    ids: DemoIds;
    /** The demo pack with its tokens resolved */
    pack: DemoPack;
};

export type Tx = Prisma.TransactionClient;
