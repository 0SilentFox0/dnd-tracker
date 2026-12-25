import type { Prisma, SkillTree } from '@prisma/client';

import { moveSkillTreeProgress } from './progress-move';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { assertCan } from '@/lib/server/content/access';
import {
    ContentError,
    prisma,
    withCampaignContentWrite,
} from '@/lib/server/systems/kit';
import type { Actor } from '@/lib/utils/api/actor';
import { NEED } from '@/lib/utils/api/need';
import { readTreeJson, validateTree } from '@/systems/skilltrees/rules/tree';
import { treeVersion } from '@/systems/skilltrees/rules/tree-version';

export function listSkillTrees(actor: Actor): Promise<SkillTree[]> {
    assertCan(actor, NEED.read('member'));

    return prisma.skillTree.findMany({
        where: { campaignId: actor.campaignId },
    });
}

export function readSkillTree(
    actor: Actor,
    race: string
): Promise<SkillTree | null> {
    assertCan(actor, NEED.read('member'));

    return prisma.skillTree.findFirst({
        where: { campaignId: actor.campaignId, race },
    });
}

interface SaveInput {
    treeId?: string;
    race: string;
    skills: unknown;
    expected?: string;
}

export async function saveSkillTree(
    actor: Actor,
    input: SaveInput
): Promise<SkillTree> {
    assertCan(actor, NEED.write);

    return withCampaignContentWrite(actor.campaignId, () =>
        saveLockedSkillTree(actor, input)
    );
}

async function saveLockedSkillTree(
    actor: Actor,
    input: SaveInput
): Promise<SkillTree> {
    const { campaignId } = actor;

    const { treeId, race, skills, expected } = input;

    const raw = readTreeJson(skills);

    const [mainSkills, librarySkills] = await Promise.all([
        prisma.mainSkill.findMany({
            where: { campaignId },
            select: { id: true },
        }),
        prisma.skill.findMany({ where: { campaignId }, select: { id: true } }),
    ]);

    const errors = validateTree(raw, {
        mainSkillIds: new Set(mainSkills.map((m) => m.id)),
        skillIds: new Set(librarySkills.map((s) => s.id)),
    });

    if (errors.length > 0) {
        throw new ContentError(
            `skillTree.treeErrors.${errors[0].code}`,
            400,
            errors,
            { label: errors[0].label ?? errors[0].ref }
        );
    }

    const existing =
        (treeId
            ? await prisma.skillTree.findFirst({
                  where: { id: treeId, campaignId },
              })
            : null) ??
        (await prisma.skillTree.findFirst({ where: { campaignId, race } }));

    // under the campaign lock, so nothing is written between this look and the save
    if (expected !== undefined && expected !== treeVersion(existing?.skills ?? null))
        throw new ContentError(API_ERRORS.SKILL_TREE_CONFLICT, 409);

    const rowId =
        existing?.id ??
        (
            await prisma.skillTree.create({
                data: { campaignId, race, skills: {} },
            })
        ).id;

    const oldJsonId = existing ? readTreeJson(existing.skills).id : undefined;

    if (oldJsonId && oldJsonId !== rowId)
        await moveProgressKey(
            campaignId,
            existing?.race ?? race,
            oldJsonId,
            rowId
        );

    return prisma.skillTree.update({
        where: { id: rowId },
        data: { skills: { ...raw, id: rowId, race } as Prisma.InputJsonValue },
    });
}

async function moveProgressKey(
    campaignId: string,
    race: string,
    from: string,
    to: string
) {
    await withCampaignContentWrite(campaignId, (tx) =>
        moveSkillTreeProgress(tx, campaignId, race, from, to)
    );
}
