import { redirect } from 'next/navigation';

import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { findClassRow } from '@/lib/server/content/page-rows';
import { toGameClassData } from '@/lib/utils/characters/classes/row';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function EditClassPage({
    params,
}: {
    params: Promise<{ id: string; classId: string }>;
}) {
    const { id, classId } = await params;

    const { campaign } = await requireCampaignDM(id);

    const row = await findClassRow(id, classId);

    if (!row) redirect(`/campaigns/${id}/dm/classes`);

    return (
        <>
            <OnboardingHint
                id="dm.class-map"
                className="mx-auto mb-3 max-w-5xl"
            />
            <SystemDmPage
                campaignId={id}
                section="classes"
                system={parseRules(campaign.rules).system}
                canEdit
                view={{ type: 'edit', id: classId }}
                data={toGameClassData(row)}
            />
        </>
    );
}
