import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { addExperience, xpShare } from '@/lib/constants/characters/experience';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import type { ExperienceInput } from '@/lib/schemas/characters/out-of-combat';
import { lockCharacters } from '@/lib/server/characters/lock';
import { writeCharacterLog } from '@/lib/server/characters/log';
import { ContentError } from '@/lib/server/content/errors';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';

/** The rows are locked, so the increment lands on the same values the totals were counted from. */
async function writeExperience(
    tx: Pick<Prisma.TransactionClient, 'character'>,
    campaignId: string,
    awarded: { id: string; experience: number }[],
    share: number
) {
    const groups = [
        { heroes: awarded.filter((u) => u.experience === 0), experience: 0 },
        {
            heroes: awarded.filter((u) => u.experience > 0),
            experience: { increment: share },
        },
    ];

    let written = 0;

    for (const { heroes, experience } of groups)
        if (heroes.length > 0)
            written += (
                await tx.character.updateMany({
                    where: { id: { in: heroes.map((u) => u.id) }, campaignId },
                    data: { experience },
                })
            ).count;

    if (written !== awarded.length)
        throw new ContentError(API_ERRORS.XP_CHARACTERS_INVALID, 400);
}

export async function awardExperience(
    access: CampaignAccessResult,
    body: ExperienceInput
) {
    const { campaign } = access;

    if (!campaign.rules.outOfCombat.xp)
        throw new ContentError(API_ERRORS.OOC_XP_DISABLED, 409);

    const ids = [...new Set(body.characterIds)];

    const characters = await prisma.character.findMany({
        where: {
            id: { in: ids },
            campaignId: campaign.id,
            status: CharacterStatus.ACTIVE,
        },
        select: { id: true, experience: true },
    });

    if (characters.length !== ids.length)
        throw new ContentError(API_ERRORS.XP_CHARACTERS_INVALID, 400);

    const share = xpShare(body.amount, ids.length, body.split);

    if (share === 0)
        return {
            characters: characters.map((c) => ({
                id: c.id,
                experience: c.experience,
            })),
        };

    const updated = await prisma.$transaction(async (tx) => {
        const locked = await lockCharacters(tx, ids);

        const awarded = characters.map((c) => ({
            id: c.id,
            experience: addExperience(
                locked.get(c.id)?.experience ?? c.experience,
                share
            ),
        }));

        await writeExperience(tx, campaign.id, awarded, share);

        await writeCharacterLog(
            tx,
            awarded.map((u) => ({
                campaignId: campaign.id,
                characterId: u.id,
                actorUserId: access.userId,
                kind: CharacterLogKind.XP,
                data: {
                    amount: share,
                    total: u.experience,
                    ...(body.note && { note: body.note }),
                },
            }))
        );

        return awarded;
    });

    return { characters: updated };
}
