import 'server-only';
import { ACTIVE_CHARACTER } from '@/lib/constants/characters';
import { SHOW_MEDIA_TAKE } from '@/lib/constants/media/show';
import { prisma } from '@/lib/db';
import { imageUrlSchema } from '@/lib/schemas/campaign/show-layers';
import type { OverlayRefType, ShowMediaOption } from '@/types/media/show-layers';

type Ref = { type: OverlayRefType; id: string };

const withImage = (field: string) => ({
    [field]: { not: null },
    NOT: { [field]: '' },
});

const toOptions = (
    type: OverlayRefType,
    rows: { id: string; name: string; imageUrl: string | null }[]
): ShowMediaOption[] =>
    rows.flatMap((r) =>
        r.imageUrl && imageUrlSchema.safeParse(r.imageUrl).success
            ? [{ type, id: r.id, label: r.name, imageUrl: r.imageUrl }]
            : []
    );

export async function searchShowMedia(
    campaignId: string,
    q: string
): Promise<ShowMediaOption[]> {
    const base = {
        campaignId,
        name: q ? { contains: q, mode: 'insensitive' as const } : undefined,
    };

    const page = {
        orderBy: { name: 'asc' as const },
        take: SHOW_MEDIA_TAKE,
    };

    const [characters, units, artifacts, acquaintances] = await Promise.all([
        prisma.character.findMany({
            where: { ...base, ...ACTIVE_CHARACTER, ...withImage('avatar') },
            select: { id: true, name: true, avatar: true },
            ...page,
        }),
        prisma.unit.findMany({
            where: { ...base, ...withImage('avatar') },
            select: { id: true, name: true, avatar: true },
            ...page,
        }),
        prisma.artifact.findMany({
            where: { ...base, ...withImage('icon') },
            select: { id: true, name: true, icon: true },
            ...page,
        }),
        prisma.acquaintance.findMany({
            where: { ...base, ...withImage('avatarUrl') },
            select: { id: true, name: true, avatarUrl: true },
            ...page,
        }),
    ]);

    return [
        ...toOptions(
            'character',
            characters.map((r) => ({ ...r, imageUrl: r.avatar }))
        ),
        ...toOptions(
            'unit',
            units.map((r) => ({ ...r, imageUrl: r.avatar }))
        ),
        ...toOptions(
            'artifact',
            artifacts.map((r) => ({ ...r, imageUrl: r.icon }))
        ),
        ...toOptions(
            'acquaintance',
            acquaintances.map((r) => ({ ...r, imageUrl: r.avatarUrl }))
        ),
    ];
}

export async function lookupShowMedia(
    campaignId: string,
    { type, id }: Ref
): Promise<ShowMediaOption | null> {
    const where = { id, campaignId };

    const select = { id: true, name: true };

    const found = async (): Promise<
        { id: string; name: string; imageUrl: string | null } | null
    > => {
        switch (type) {
            case 'character': {
                const r = await prisma.character.findFirst({
                    where,
                    select: { ...select, avatar: true },
                });

                return r && { ...r, imageUrl: r.avatar };
            }
            case 'unit': {
                const r = await prisma.unit.findFirst({
                    where,
                    select: { ...select, avatar: true },
                });

                return r && { ...r, imageUrl: r.avatar };
            }
            case 'artifact': {
                const r = await prisma.artifact.findFirst({
                    where,
                    select: { ...select, icon: true },
                });

                return r && { ...r, imageUrl: r.icon };
            }
            case 'acquaintance': {
                const r = await prisma.acquaintance.findFirst({
                    where,
                    select: { ...select, avatarUrl: true },
                });

                return r && { ...r, imageUrl: r.avatarUrl };
            }
        }
    };

    const row = await found();

    return row ? (toOptions(type, [row])[0] ?? null) : null;
}
