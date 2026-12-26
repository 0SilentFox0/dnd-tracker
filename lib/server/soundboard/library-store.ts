import type {
    Prisma,
    SoundLibraryItem,
    SoundPreset as PresetRow,
} from '@prisma/client';
import { createHash } from 'node:crypto';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    BUILTIN_SOUNDS,
    PRESET_SLOTS,
    STARTER_PRESETS,
} from '@/lib/constants/media/soundboard';
import { prisma } from '@/lib/db';
import { assertLimit, getUserPlan } from '@/lib/server/billing/entitlements';
import { lockUserSounds } from '@/lib/server/soundboard/user-lock';
import {
    removeSoundObject,
    soundObjectPath,
    soundPathOwnedBy,
    verifyUploadedSound,
} from '@/lib/supabase/storage/soundboard-storage';
import { ContentError } from '@/lib/utils/api/content-error';
import type {
    LibrarySoundRow,
    SoundLibrary,
    SoundPreset,
} from '@/types/media/soundboard';

export type CreateLibrarySoundInput = {
    path: string;
    name?: string | null;
    icon?: string;
    color?: string | null;
    volume?: number;
    durationMs: number;
    source: 'upload' | 'record' | 'link';
    sourceUrl?: string;
};

export type UpdateLibrarySoundInput = {
    name?: string | null;
    icon?: string;
    color?: string | null;
    volume?: number;
};

export const toSlots = (value: unknown): (string | null)[] =>
    Array.isArray(value)
        ? value.map((v) => (typeof v === 'string' ? v : null))
        : [];

export const toPreset = (row: PresetRow): SoundPreset => ({
    id: row.id,
    name: row.name,
    slots: toSlots(row.slots),
    sortOrder: row.sortOrder,
});

const toRow = (row: SoundLibraryItem): LibrarySoundRow => ({
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    volume: row.volume,
    url: row.url,
    durationMs: row.durationMs,
    sourceUrl: row.sourceUrl,
});

const padSlots = (ids: readonly string[]): (string | null)[] =>
    Array.from({ length: PRESET_SLOTS }, (_, i) => ids[i] ?? null);

const SEEDED_FLAG = 'sound-presets-seeded';

async function seedStarterPresets(userId: string): Promise<void> {
    const where = { userId_key: { userId, key: SEEDED_FLAG } };

    const seeded = () =>
        prisma.userOnboardingFlag.findUnique({ where, select: { id: true } });

    if (await seeded()) return;

    await prisma.$transaction(async (tx) => {
        await lockUserSounds(tx, userId);

        if (
            await tx.userOnboardingFlag.findUnique({
                where,
                select: { id: true },
            })
        )
            return;

        const count = await tx.soundPreset.count({ where: { userId } });

        if (count === 0)
            await tx.soundPreset.createMany({
                data: STARTER_PRESETS.map((preset, index) => ({
                    userId,
                    name: preset.nameKey,
                    slots: padSlots(preset.ids),
                    sortOrder: index,
                })),
            });

        await tx.userOnboardingFlag.upsert({
            where,
            create: { userId, key: SEEDED_FLAG, value: '1' },
            update: { value: '1' },
        });
    });
}

export async function getLibrary(userId: string): Promise<SoundLibrary> {
    await seedStarterPresets(userId);

    const [sounds, presets] = await Promise.all([
        prisma.soundLibraryItem.findMany({
            where: { userId },
            orderBy: { createdAt: 'asc' },
        }),
        prisma.soundPreset.findMany({
            where: { userId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        }),
    ]);

    return { sounds: sounds.map(toRow), presets: presets.map(toPreset) };
}

export const libraryEtag = (library: SoundLibrary): string =>
    createHash('sha1').update(JSON.stringify(library)).digest('hex');

async function ownedSound(
    userId: string,
    id: string
): Promise<SoundLibraryItem> {
    const row = await prisma.soundLibraryItem.findFirst({
        where: { id, userId },
    });

    if (!row) throw new ContentError(API_ERRORS.SOUND_NOT_FOUND, 404);

    return row;
}

export async function assertLibraryRoom(
    userId: string,
    db: Pick<
        Prisma.TransactionClient,
        'soundLibraryItem' | 'user' | 'campaign'
    > = prisma
): Promise<void> {
    const count = await db.soundLibraryItem.count({ where: { userId } });

    assertLimit(await getUserPlan(userId, db), 'sounds', count);
}

export async function createLibrarySound(
    userId: string,
    input: CreateLibrarySoundInput
): Promise<LibrarySoundRow> {
    await assertLibraryRoom(userId);

    if (!soundPathOwnedBy(input.path, userId))
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    const verified = await verifyUploadedSound(input.path);

    if (!verified.ok) throw new ContentError(verified.message, 400);

    const row = await prisma.$transaction(async (tx) => {
        await lockUserSounds(tx, userId);
        await assertLibraryRoom(userId, tx);

        const duplicate = await tx.soundLibraryItem.findFirst({
            where: { userId, url: verified.value },
            select: { id: true },
        });

        if (duplicate) throw new ContentError(API_ERRORS.TRACK_DUPLICATE, 409);

        return tx.soundLibraryItem.create({
            data: {
                userId,
                name: input.name ?? null,
                icon: input.icon,
                color: input.color ?? null,
                volume: input.volume,
                url: verified.value,
                durationMs: input.durationMs,
                source: input.source,
                sourceUrl: input.sourceUrl ?? null,
            },
        });
    });

    return toRow(row);
}

export async function updateLibrarySound(
    userId: string,
    id: string,
    patch: UpdateLibrarySoundInput
): Promise<LibrarySoundRow> {
    await ownedSound(userId, id);

    await prisma.soundLibraryItem.updateMany({
        where: { id, userId },
        data: patch,
    });

    return toRow(await ownedSound(userId, id));
}

export async function deleteLibrarySound(
    userId: string,
    id: string
): Promise<void> {
    const row = await ownedSound(userId, id);

    await prisma.$transaction(async (tx) => {
        await lockUserSounds(tx, userId);

        const presets = await tx.soundPreset.findMany({ where: { userId } });

        for (const preset of presets) {
            const slots = toSlots(preset.slots);

            if (!slots.includes(id)) continue;

            await tx.soundPreset.update({
                where: { id: preset.id },
                data: { slots: slots.map((s) => (s === id ? null : s)) },
            });
        }

        await tx.soundLibraryItem.deleteMany({ where: { id, userId } });
    });

    const path = soundObjectPath(row.url);

    if (path) await removeSoundObject(path);
}

export async function findPlayableFor(
    userId: string,
    soundId: string
): Promise<{ volume: number; url: string } | null> {
    if (soundId.startsWith('builtin:')) {
        const builtin = BUILTIN_SOUNDS.find((s) => s.id === soundId);

        return builtin ? { volume: 1, url: builtin.url } : null;
    }

    const row = await prisma.soundLibraryItem.findFirst({
        where: { id: soundId, userId },
        select: { volume: true, url: true },
    });

    return row ?? null;
}

export async function discardUploadedSound(
    userId: string,
    path: string
): Promise<void> {
    if (!soundPathOwnedBy(path, userId))
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    // the client discards after any failed save, also when only the answer was lost
    const saved = await prisma.soundLibraryItem.findFirst({
        where: { userId, url: { endsWith: `/${path}` } },
        select: { id: true },
    });

    if (!saved) await removeSoundObject(path);
}
