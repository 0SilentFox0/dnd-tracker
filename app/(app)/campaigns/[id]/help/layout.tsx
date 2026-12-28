import type { ReactNode } from 'react';

import '@/lib/server/systems/registry';
import { CampaignGameShell } from '@/app/(app)/campaigns/[id]/campaign-game-shell';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { requireCampaignMember } from '@/lib/server/campaigns/access';

export default async function CampaignHelpLayout({
    children,
    params,
}: {
    children: ReactNode;
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const access = await requireCampaignMember(id);

    const t = await getTranslator(await getRequestLocale(), 'onboarding');

    return (
        <CampaignGameShell
            campaign={access.campaign}
            viewer={access}
            active="help"
            title={t('ui.helpTitle')}
        >
            {children}
        </CampaignGameShell>
    );
}
