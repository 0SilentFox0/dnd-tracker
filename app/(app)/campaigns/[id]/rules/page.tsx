import '@/lib/server/systems/registry';
import { CampaignGameShell } from '@/app/(app)/campaigns/[id]/campaign-game-shell';
import { RuleBook } from '@/components/rule-book/RuleBook';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { buildRuleBook } from '@/lib/server/campaigns/rule-book';

export default async function RuleBookPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const access = await requireCampaignMember(id);

    const locale = await getRequestLocale();

    const [sections, t] = await Promise.all([
        buildRuleBook(access.campaign.rules, locale),
        getTranslator(locale, 'ruleBook'),
    ]);

    return (
        <CampaignGameShell
            campaign={access.campaign}
            viewer={access}
            active="rule-book"
            title={t('title')}
        >
            <RuleBook
                sections={sections}
                labels={{
                    title: t('title'),
                    toc: t('toc'),
                    empty: t('empty'),
                    footnote: t('footnote'),
                }}
            />
        </CampaignGameShell>
    );
}
