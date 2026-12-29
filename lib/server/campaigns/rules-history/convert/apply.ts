import { Prisma } from '@prisma/client';

import { planConversion,type PreparedConversion } from './plan';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { writeRested } from '@/lib/server/characters/core/write-rested';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { ContentError } from '@/lib/server/content/errors';

const stale = () => new ContentError(API_ERRORS.MAGIC_CONVERSION_STALE, 409);

const isLockNotAvailable = (error: unknown): boolean =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.meta?.code === '55P03';

/** Writes the heroes of a switch of payment; the caller holds the campaign lock, so no hero can appear */
export async function applyConversion(
    tx: Pick<
        Prisma.TransactionClient,
        'character' | 'characterLog' | '$queryRaw' | '$executeRaw'
    >,
    {
        campaignId,
        prepared,
        expected,
        actorUserId,
    }: {
        campaignId: string;
        prepared: PreparedConversion;
        expected: string;
        actorUserId: string | null;
    }
): Promise<void> {
    const all = await tx.character.findMany({
        where: { campaignId },
        select: { id: true },
    });

    // a hero writer may hold its row while it waits for the campaign: waiting here would deadlock
    const locked = await lockCharacters(
        tx,
        all.map((c) => c.id),
        campaignId,
        { nowait: true }
    ).catch((error: unknown) => {
        throw isLockNotAvailable(error) ? stale() : error;
    });

    // read after the lock: a rest or an edit since the preparation shows here
    const active = await tx.character.findMany({
        where: { campaignId, status: CharacterStatus.ACTIVE },
        select: { id: true, updatedAt: true },
    });

    const seen = new Map(
        prepared.heroes.map((h) => [h.id, h.updatedAt.getTime()])
    );

    if (
        active.length !== seen.size ||
        active.some((c) => seen.get(c.id) !== c.updatedAt.getTime())
    )
        throw stale();

    const resources = new Map(
        [...locked].map(([id, row]) => [id, row.resources])
    );

    const { view, writes } = planConversion(prepared, resources);

    if (view.expected !== expected) throw stale();

    const changed = writes.filter((w) => w.resources !== resources.get(w.id));

    if (changed.length > 0) await writeRested(tx, campaignId, changed);

    await writeCharacterLog(
        tx,
        writes.map((w) => ({
            campaignId,
            characterId: w.id,
            actorUserId,
            kind: CharacterLogKind.MAGIC_CONVERT,
            data: w.log,
        }))
    );
}
