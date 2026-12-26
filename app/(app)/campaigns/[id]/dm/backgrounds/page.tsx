import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function DMBackgroundsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { campaign } = await requireCampaignDM(id);

    if (!classesEnabled(parseRules(campaign.rules)))
        return (
            <p className="p-4">
                {(await getTranslator(await getRequestLocale(), 'backgrounds'))(
                    'page.classesOnly'
                )}
            </p>
        );

    return (
        <SystemDmPage
            campaignId={id}
            section="backgrounds"
            system={parseRules(campaign.rules).system}
        />
    );
}
