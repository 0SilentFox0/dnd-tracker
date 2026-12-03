import { redirect } from 'next/navigation';

import { SystemDmPage } from '@/components/systems/SystemDmPage';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { getTranslator } from '@/lib/i18n/translator';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { findBackgroundRow } from '@/lib/server/content/page-rows';
import { toBackgroundData } from '@/lib/utils/backgrounds/row';
import { parseRules } from '@/lib/utils/rules/schema';

export default async function EditBackgroundPage({
    params,
}: {
    params: Promise<{ id: string; backgroundId: string }>;
}) {
    const { id, backgroundId } = await params;

    const { campaign } = await requireCampaignDM(id);

    if (!parseRules(campaign.rules).classes.enabled)
        return (
            <p className="p-4">
                {(await getTranslator(await getRequestLocale(), 'backgrounds'))(
                    'page.classesOnly'
                )}
            </p>
        );

    const row = await findBackgroundRow(id, backgroundId);

    if (!row) redirect(`/campaigns/${id}/dm/backgrounds`);

    return (
        <>
            <SystemDmPage
                campaignId={id}
                section="backgrounds"
                system={parseRules(campaign.rules).system}
                canEdit
                view={{ type: 'edit', id: backgroundId }}
                data={toBackgroundData(row)}
            />
        </>
    );
}
