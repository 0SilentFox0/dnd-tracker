import '@/lib/server/systems/registry';
import { CampaignGameShell } from '@/app/(app)/campaigns/[id]/campaign-game-shell';
import { RuleBook } from '@/components/rule-book/RuleBook';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readCampaignLore } from '@/lib/server/campaigns/lore/store';
import { buildRuleBook } from '@/lib/server/campaigns/rule-book';
import { logger } from '@/lib/utils/common/logger';

export default async function RuleBookPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ view?: string }>;
}) {
    const { id } = await params;

    const access = await requireCampaignMember(id);

    const locale = await getRequestLocale();

    const [lore, t, { view }] = await Promise.all([
        readCampaignLore(id).catch((error: unknown) => {
            logger.error('rule book: lore not read', { campaignId: id }, error);

            return undefined;
        }),
        getTranslator(locale, 'ruleBook'),
        searchParams,
    ]);

    const asPlayer = view === 'player';

    const sections = await buildRuleBook(access.campaign.rules, locale, lore, {
        dm: access.isDM && !asPlayer,
    });

    // unread lore is not the same as none written
    const preview =
        access.isDM && asPlayer
            ? { noLore: !!lore && !sections.some((s) => s.id === 'lore') }
            : undefined;

    return (
        <CampaignGameShell
            campaign={access.campaign}
            viewer={access}
            active="rule-book"
            title={t('title')}
        >
            <RuleBook
                campaignId={id}
                sections={sections}
                preview={preview}
            />
        </CampaignGameShell>
    );
}
