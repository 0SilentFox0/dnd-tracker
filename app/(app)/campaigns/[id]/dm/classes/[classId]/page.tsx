import { redirect } from 'next/navigation';

import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findClassRow } from '@/lib/server/content/page-rows';
import { toGameClassData } from '@/lib/utils/characters/classes/row';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function EditClassPage({
    params,
}: {
    params: Promise<{ id: string; classId: string }>;
}) {
    const { id, classId } = await params;

    const { campaign } = await requireCampaignMember(id);

    const row = await findClassRow(id, classId);

    if (!row) redirect(`/campaigns/${id}/dm/classes`);

    return (
        <ReadOnlyContent>
            <OnboardingHint
                id="dm.class-map"
                className="mx-auto mb-3 max-w-5xl"
            />
            <SystemDmPage
                campaignId={id}
                section="classes"
                system={parseRules(campaign.rules).system}
                view={{ type: 'edit', id: classId }}
                data={toGameClassData(row)}
            />
        </ReadOnlyContent>
    );
}
