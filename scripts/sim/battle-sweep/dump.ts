import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { flatSlots } from './diff-dumps';
import type { RowCounts } from './row-counts';

import { prisma } from '@/lib/db';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';

const VOLATILE: ReadonlyArray<[RegExp, string]> = [
    [/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/g, '<time>'],
    [/(?<=[:[,])1[7-9]\d{11}(?=[,}\]])/g, '"<ms>"'],
    [/\b1[7-9]\d{11}\b/g, '<ms>'],
    [
        /\b[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}\b/g,
        '<uuid>',
    ],
];

/** Times and minted ids out, keys sorted: what is left is equal for two runs of one seed. */
export const normalised = (value: unknown): unknown =>
    JSON.parse(
        VOLATILE.reduce(
            (text, [pattern, mark]) => text.replace(pattern, mark),
            stableStringify(value)
        )
    );

interface TracedBattle {
    id: string;
    initiativeOrder: ReadonlyArray<{
        basicInfo: { id: string; name: string };
        battleData: { system?: unknown };
    }>;
}

export const slotTrace: Array<{
    step: string;
    name: string;
    system: unknown;
}> = [];

const lastSlot = new Map<string, string>();

/** Module state often lives within one turn: every change of a participant's slot is kept, not only the last one */
export function traceSlots(step: string, battle: TracedBattle): void {
    for (const { basicInfo, battleData } of battle.initiativeOrder) {
        const key = `${battle.id}|${basicInfo.id}`;

        const system: unknown = JSON.parse(
            JSON.stringify(battleData.system ?? null)
        );

        // a field that only moved under `ext` is not a change: it would shift the trace against the reference
        const state = stableStringify(flatSlots(system));

        if (lastSlot.get(key) === state) continue;

        lastSlot.set(key, state);
        slotTrace.push({ step, name: basicInfo.name, system });
    }
}

const withoutLog = (details: unknown) => {
    const { log: _, ...rest } = (details ?? {}) as Record<string, unknown>;

    return rest;
};

async function battleDump(id: string) {
    const scene = await prisma.battleScene.findUniqueOrThrow({
        where: { id },
        omit: { rules: true, participants: true },
        include: {
            mapState: { omit: { battleId: true } },
            battleParticipants: {
                omit: { battleId: true, snapshotHash: true },
                orderBy: [{ isPending: 'asc' }, { orderIndex: 'asc' }],
            },
            battleEvents: {
                omit: { id: true, battleId: true, resultText: true },
                orderBy: { seq: 'asc' },
            },
            _count: { select: { battleSnapshots: true } },
        },
    });

    return {
        ...scene,
        battleEvents: scene.battleEvents.map((e) => ({
            ...e,
            details: withoutLog(e.details),
        })),
    };
}

/** Everything a run left behind before its cleanup, one file per template. */
export async function writeDump(
    dir: string,
    run: {
        key: string;
        battleIds: readonly string[];
        heroIds: readonly string[];
        rowsBefore: RowCounts;
        rowsAfter: RowCounts;
        texts: Record<string, unknown>;
    }
): Promise<string> {
    const battles: Record<string, unknown> = {};

    for (const id of run.battleIds) battles[id] = await battleDump(id);

    const byHero = { characterId: { in: [...run.heroIds] } };

    const dump = {
        ...run.texts,
        slotTrace,
        rowsCreated: Object.fromEntries(
            Object.entries(run.rowsAfter)
                .map(([table, n]) => [table, n - (run.rowsBefore[table] ?? 0)])
                .filter(([, n]) => n !== 0)
        ),
        battles,
        heroes: await prisma.character.findMany({
            where: { id: { in: [...run.heroIds] } },
            orderBy: { id: 'asc' },
            include: { inventory: { omit: { id: true } } },
        }),
        heroLog: await prisma.characterLog.findMany({
            where: byHero,
            omit: { id: true },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
    };

    mkdirSync(dir, { recursive: true });

    const file = join(dir, `${run.key}.json`);

    writeFileSync(file, `${JSON.stringify(normalised(dump), null, 1)}\n`);

    return file;
}
