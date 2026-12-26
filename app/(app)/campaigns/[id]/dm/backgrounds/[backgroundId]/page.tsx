import { redirect } from 'next/navigation';

import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { systemServerOf } from '@/lib/server/systems/registry';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function EditBackgroundPage({
    params,
}: {
    params: Promise<{ id: string; backgroundId: string }>;
}) {
    const { id, backgroundId } = await params;

    const { campaign } = await requireCampaignDM(id);

    const rules = parseRules(campaign.rules);

    if (!classesEnabled(rules))
        return (
            <p className="p-4">
                {(await getTranslator(await getRequestLocale(), 'backgrounds'))(
                    'page.classesOnly'
                )}
            </p>
        );

    const page = await systemServerOf(rules).dmPages?.backgrounds?.({
        campaignId: id,
        rest: [backgroundId],
    });

    if (!page) redirect(`/campaigns/${id}/dm/backgrounds`);

    return (
        <SystemDmPage
            campaignId={id}
            section="backgrounds"
            system={rules.system}
            view={page.view}
            data={page.data}
        />
    );
}
