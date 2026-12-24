import {
    bodyOf,
    invalidate,
    type OperationContext,
    owned,
} from './operation-context';

import { ReferenceKind } from '@/lib/cache/tags';
import { prisma } from '@/lib/db';
import { detachRefs } from '@/lib/server/content/detach-refs';

export async function removeSpellFromGroup(ctx: OperationContext) {
    const { actor, param } = ctx;

    await owned(
        await prisma.spell.findFirst({
            where: {
                id: param('spellId'),
                campaignId: actor.campaignId,
            },
        }),
        actor
    );

    const result = await prisma.spell.update({
        where: { id: param('spellId') },
        data: { groupId: null },
        include: { spellGroup: true },
    });

    invalidate(actor, ReferenceKind.SPELLS);

    return result;
}

export async function removeAllSpellsFromGroup(ctx: OperationContext) {
    const { actor, param } = ctx;

    await owned(
        await prisma.spellGroup.findFirst({
            where: {
                id: param('groupId'),
                campaignId: actor.campaignId,
            },
        }),
        actor
    );
    await prisma.spell.updateMany({
        where: {
            campaignId: actor.campaignId,
            groupId: param('groupId'),
        },
        data: { groupId: null },
    });
    invalidate(actor, ReferenceKind.SPELLS);

    return { ok: true };
}

export async function deleteSpellsByLevel(ctx: OperationContext) {
    const { actor, body } = ctx;

    const { level, spellIds } = bodyOf('spells.delete-by-level', body);

    const where = {
        campaignId: actor.campaignId,
        level,
        id: { in: spellIds },
    };

    const doomed = await prisma.spell.findMany({
        where,
        select: { id: true },
    });

    await detachRefs(
        prisma,
        actor.campaignId,
        'spell',
        doomed.map((s) => s.id)
    );

    const result = await prisma.spell.deleteMany({ where });

    invalidate(actor, ReferenceKind.SPELLS);

    return { ok: true, deleted: result.count };
}
