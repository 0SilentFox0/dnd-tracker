import { CampaignLimitNotice } from '@/components/campaigns/CampaignLimitNotice';
import { NewCampaignForm } from '@/components/campaigns/NewCampaignForm';
import { getAuthUser } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { getCampaignLimitStatus } from '@/lib/server/campaigns/lifecycle/campaign-limit';

export default async function NewCampaignPage() {
    const user = await getAuthUser();

    const status = user ? await getCampaignLimitStatus(user.id) : null;

    if (!status || status.allowed) return <NewCampaignForm />;

    const locale = await getRequestLocale();

    const [t, tErrors] = await Promise.all([
        getTranslator(locale, 'campaigns'),
        getTranslator(locale, 'errors'),
    ]);

    return (
        <CampaignLimitNotice
            title={t('limit.title')}
            message={
                status.billing
                    ? tErrors('planLimit', { limit: status.limit })
                    : tErrors('campaignLimit')
            }
            backLabel={t('limit.back')}
            seePlansLabel={status.billing ? t('limit.seePlans') : undefined}
        />
    );
}
