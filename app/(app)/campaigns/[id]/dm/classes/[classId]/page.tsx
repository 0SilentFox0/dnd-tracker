import { redirect } from 'next/navigation';

import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { systemServerOf } from '@/lib/server/systems/registry';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function EditClassPage({
    params,
}: {
    params: Promise<{ id: string; classId: string }>;
}) {
    const { id, classId } = await params;

    const { campaign } = await requireCampaignMember(id);

    const rules = parseRules(campaign.rules);

    const page = await systemServerOf(rules).dmPages?.classes?.({
        campaignId: id,
        rest: [classId],
    });

    if (!page) redirect(`/campaigns/${id}/dm/classes`);

    return (
        <ReadOnlyContent>
            <OnboardingHint
                id="dm.class-map"
                className="mx-auto mb-3 max-w-5xl"
            />
            <SystemDmPage
                campaignId={id}
                section="classes"
                system={rules.system}
                view={page.view}
                data={page.data}
            />
        </ReadOnlyContent>
    );
}
