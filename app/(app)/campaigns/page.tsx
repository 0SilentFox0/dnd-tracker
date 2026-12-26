import type { ReactNode } from 'react';
import Link from 'next/link';
import { Lock, Map as MapIcon, Plus } from 'lucide-react';

import { CampaignCard } from '@/components/campaigns/list/CampaignCard';
import { CampaignCardCover } from '@/components/campaigns/list/CampaignCardCover';
import { CampaignCardLink } from '@/components/campaigns/list/CampaignCardLink';
import { CampaignsDbError } from '@/components/campaigns/list/CampaignsDbError';
import { CampaignsHeader } from '@/components/campaigns/list/CampaignsHeader';
import { TemplateTiles } from '@/components/campaigns/templates/TemplateTiles';
import { EmptyState } from '@/components/common/states';
import { type GameShellNavItem } from '@/components/hud';
import { HudCard, HudPage } from '@/components/hud/page';
import { GameShell } from '@/components/layout/GameShell';
import { Button } from '@/components/ui/button';
import { getAuthUser } from '@/lib/auth';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { RouteScope } from '@/lib/i18n/scopes/route-scope';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { getCampaignLimitStatus } from '@/lib/server/campaigns/lifecycle/campaign-limit';
import {
    isDbUnreachable,
    listCampaignsForUser,
} from '@/lib/server/campaigns/pages/list-for-user';
import { DEMO_FAILED_NOTICE } from '@/lib/utils/campaigns/notice';

const COVER_CARD =
    'relative overflow-hidden !p-0 after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-hud-line after:transition-colors hover:after:border-hud-muted  data-[tone=active]:after:border-hud-line';

export default async function CampaignsPage({
    searchParams,
}: {
    searchParams: Promise<{ notice?: string }>;
}) {
    const query = await searchParams;

    const locale = await getRequestLocale();

    const [user, t, tCommon] = await Promise.all([
        getAuthUser(),
        getTranslator(locale, 'campaigns'),
        getTranslator(locale, 'common'),
    ]);

    const navItems: GameShellNavItem[] = [
        {
            id: 'campaigns',
            label: tCommon('gameNavigation.campaigns'),
            href: '/campaigns',
        },
    ];

    const renderPage = (content: ReactNode) => (
        <RouteScope route="list">
            <GameShell
                items={navItems}
                activeId="campaigns"
                title={tCommon('gameNavigation.campaigns')}
            >
                {content}
            </GameShell>
        </RouteScope>
    );

    const userId = user.id;

    let data: Awaited<ReturnType<typeof listCampaignsForUser>>;

    let limit: Awaited<ReturnType<typeof getCampaignLimitStatus>>;

    try {
        [data, limit] = await Promise.all([
            listCampaignsForUser(userId),
            getCampaignLimitStatus(userId),
        ]);
    } catch (error: unknown) {
        console.error('Error fetching campaigns:', error);

        if (isDbUnreachable(error)) {
            return renderPage(<CampaignsDbError t={t} />);
        }

        throw error;
    }

    const { campaigns, templates, demoCopyId } = data;

    const canCreate = limit.allowed;

    const limitText = limit.billing
        ? t('limit.plan', { limit: limit.limit })
        : t('page.limitReached');

    return renderPage(
        <HudPage className="hud-wide">
            <CampaignsHeader limit={limit} limitText={limitText} t={t} />

            {query.notice === DEMO_FAILED_NOTICE && (
                <p role="alert" className="mb-4 text-sm text-hud-bone">
                    {t('demo.failed')}
                </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <HudCard asChild className={COVER_CARD}>
                    <Link
                        href="/demo"
                        prefetch={false}
                        className="flex h-full flex-col"
                    >
                        <CampaignCardCover src={null} />
                        <div className="relative -mt-5 flex flex-1 flex-col gap-2 p-4">
                            <h2 className="hud-sc text-lg text-hud-ink">
                                {t('demo.title')}
                            </h2>
                            <p className="text-sm text-hud-muted">
                                {t('demo.description')}
                            </p>
                            <span className="mt-auto flex min-h-11 items-center justify-center rounded-sm border border-hud-accent bg-hud-field px-4 text-sm font-medium text-hud-ink">
                                {t(demoCopyId ? 'card.continue' : 'demo.start')}
                            </span>
                        </div>
                    </Link>
                </HudCard>
                {campaigns.map((campaign) => (
                    <CampaignCard
                        key={campaign.id}
                        campaign={{ id: campaign.id, name: campaign.name }}
                        canDelete={campaign.dmUserId === userId}
                    >
                        <CampaignCardLink
                            campaign={campaign}
                            userId={userId}
                            t={t}
                        />
                    </CampaignCard>
                ))}
                {canCreate ? (
                    <Link
                        href="/campaigns/new"
                        className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-hud-line p-4 text-hud-ink hover:border-hud-muted"
                    >
                        <Plus className="size-6" aria-hidden />
                        {t('page.new')}
                    </Link>
                ) : (
                    <div
                        aria-disabled="true"
                        className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-hud-line/50 p-4 text-center text-sm text-hud-muted"
                    >
                        <Lock className="size-5" aria-hidden />
                        {limitText}
                    </div>
                )}
            </div>

            {templates.length > 0 && (
                <section className="mt-8 space-y-3">
                    <h2 className="hud-sc text-xl text-hud-ink">
                        {t('page.templates')}
                    </h2>
                    <TemplateTiles templates={templates} />
                </section>
            )}

            {campaigns.length === 0 && (
                <EmptyState
                    icon={MapIcon}
                    title={t('page.empty.title')}
                    action={
                        <Button asChild>
                            <Link href="/campaigns/new">
                                {t('page.empty.action')}
                            </Link>
                        </Button>
                    }
                />
            )}
        </HudPage>
    );
}
