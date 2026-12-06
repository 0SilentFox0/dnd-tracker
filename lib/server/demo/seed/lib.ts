import type { Prisma } from '@prisma/client';

import type { DemoIds } from './ids';

export const json = (value: unknown) => value as Prisma.InputJsonValue;

export type NamedRow = { id: string; name: string; [key: string]: unknown };

export const named = (
    rows: readonly NamedRow[],
    name: string,
    kind: string
) => {
    const row = rows.find((candidate) => candidate.name === name);

    if (!row) throw new Error(`SRD template is missing ${kind} “${name}”.`);

    return row;
};

export const targetId = (
    rows: readonly NamedRow[],
    idMap: ReadonlyMap<string, string>,
    name: string,
    kind: string
) => {
    const source = named(rows, name, kind);

    const id = idMap.get(source.id);

    if (!id)
        throw new Error(
            `Could not map SRD ${kind} “${name}” into the demo campaign.`
        );

    return id;
};

export const picked = (
    id: string,
    picks?: Record<string, Array<{ id: string }>>
) => ({
    id,
    ...(picks && { picks }),
});

export type SeedCtx = {
    campaignId: string;
    userId: string;
    ids: DemoIds;
};

export const MAPS = {
    world: '/example-demo/maps/world.jpg',
    alderwake: '/example-demo/maps/alderwake.jpg',
    grove: '/example-demo/maps/grove.jpg',
    vault: '/example-demo/maps/vault.jpg',
    battle: '/battle-maps/demo-briarwood.jpg',
} as const;

export type Tx = Prisma.TransactionClient;
