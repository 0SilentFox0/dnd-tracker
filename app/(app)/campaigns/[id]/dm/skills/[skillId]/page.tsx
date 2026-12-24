import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { prisma } from '@/lib/db';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { parseRules } from '@/lib/utils/rules/schema';
import type { MainSkill } from '@/systems/skilltrees/types';

export default async function EditSkillPage({
    params,
}: {
    params: Promise<{ id: string; skillId: string }>;
}) {
    const { id: campaignId, skillId } = await params;

    const { campaign } = await requireCampaignMember(campaignId);

    const [spells, mainSkills] = await Promise.all([
        prisma.spell.findMany({
            where: { campaignId },
            select: { id: true, name: true },
            orderBy: { createdAt: 'desc' },
        }),
        prisma.mainSkill.findMany({
            where: { campaignId },
            orderBy: { name: 'asc' },
        }),
    ]);

    const initialMainSkills: MainSkill[] = mainSkills.map((ms) => ({
        id: ms.id,
        campaignId: ms.campaignId,
        name: ms.name,
        color: ms.color,
        icon: ms.icon ?? null,
        createdAt: ms.createdAt.toISOString(),
        updatedAt: ms.updatedAt.toISOString(),
    }));

    return (
        <ReadOnlyContent>
        <SystemDmPage
            campaignId={campaignId}
            section="skills"
            system={parseRules(campaign.rules).system}
            view={{ type: 'edit', id: skillId }}
            data={{ spells, mainSkills: initialMainSkills }}
        />
        </ReadOnlyContent>
    );
}
