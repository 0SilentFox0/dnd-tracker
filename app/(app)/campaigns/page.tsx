import type { ReactNode } from 'react';
import Link from 'next/link';
import { Compass, Lock, Map as MapIcon, Plus } from 'lucide-react';

import { CampaignCover } from '@/components/campaigns/CampaignCover';
import { JoinCampaignDialog } from '@/components/campaigns/join/JoinCampaignDialog';
import { CampaignCard } from '@/components/campaigns/list/CampaignCard';
import { TemplateTiles } from '@/components/campaigns/templates/TemplateTiles';
import { EmptyState, ErrorState } from '@/components/common/states';
import { type GameShellNavItem } from '@/components/hud';
import { HudCard, HudPage, HudPanel } from '@/components/hud/page';
import { GameShell } from '@/components/layout/GameShell';
import { Button } from '@/components/ui/button';
import { getAuthUser } from '@/lib/auth';
import { CampaignRole } from '@/lib/constants/campaigns';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { RouteScope } from '@/lib/i18n/route-scope';
import { getTranslator } from '@/lib/i18n/translator';
import { getCampaignLimitStatus } from '@/lib/server/campaigns/campaign-limit';
import {
    isDbUnreachable,
    listCampaignsForUser,
} from '@/lib/server/campaigns/list-for-user';
import { SUBSCRIPTION_HREF } from '@/lib/utils/billing/upsell';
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

    const cover = (src?: string | null, name?: string) => (
        <div className="relative h-[120px] overflow-hidden after:absolute after:inset-0 after:bg-linear-to-b after:from-transparent after:from-30% after:to-hud-panel">
            <CampaignCover src={src} name={name} width={700} height={280} />
        </div>
    );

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
            return renderPage(
                <HudPage>
                    <HudPanel className="space-y-3">
                        <h2 className="hud-sc text-xl text-hud-ink">
                            {t('page.dbError.title')}
                        </h2>
                        <ErrorState
                            error={new Error(t('page.dbError.message'))}
                        />
                        <div className="rounded-lg bg-hud-field p-4">
                            <p className="mb-2 text-sm font-semibold text-hud-ink">
                                {t('page.dbError.fixTitle')}
                            </p>
                            <ol className="list-inside list-decimal space-y-1 text-sm text-hud-bone">
                                <li>{t('page.dbError.steps.dashboard')}</li>
                                <li>{t('page.dbError.steps.pooling')}</li>
                                <li>{t('page.dbError.steps.env')}</li>
                                <li>{t('page.dbError.steps.restart')}</li>
                            </ol>
                        </div>
                    </HudPanel>
                </HudPage>
            );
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
            <header className="mb-5 flex flex-col gap-4 border-b border-hud-line pt-1 pb-4 sm:mb-6 sm:pb-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-hud-line bg-hud-panel text-hud-muted sm:size-12">
                        <Compass aria-hidden className="size-5 sm:size-6" />
                    </span>
                    <h1 className="hud-sc text-3xl leading-tight text-hud-ink sm:text-4xl">
                        {t('page.title')}
                    </h1>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <JoinCampaignDialog />
                    {canCreate ? (
                        <Button
                            size="lg"
                            className="flex-1 border border-hud-line sm:flex-none"
                            asChild
                        >
                            <Link href="/campaigns/new">
                                <Plus aria-hidden />
                                {t('page.new')}
                            </Link>
                        </Button>
                    ) : (
                        <span className="flex flex-wrap items-center gap-x-3 text-sm text-hud-muted">
                            {limitText}
                            {limit.billing && (
                                <Link
                                    href={SUBSCRIPTION_HREF}
                                    className="text-hud-ink underline"
                                >
                                    {t('limit.seePlans')}
                                </Link>
                            )}
                        </span>
                    )}
                </div>
            </header>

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
                        {cover(null)}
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
                {campaigns.map((campaign) => {
                    const userMember = campaign.members.find(
                        (m) => m.userId === userId
                    );

                    const isDM = userMember?.role === CampaignRole.DM;

                    return (
                        <CampaignCard
                            key={campaign.id}
                            campaign={{ id: campaign.id, name: campaign.name }}
                            canDelete={campaign.dmUserId === userId}
                        >
                            <Link
                                href={`/campaigns/${campaign.id}`}
                                className="flex h-full flex-col"
                            >
                                {cover(campaign.coverImage, campaign.name)}
                                <div className="relative -mt-5 flex flex-1 flex-col gap-3 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <h2 className="hud-sc text-lg text-hud-ink">
                                            {campaign.name}
                                        </h2>
                                        <span
                                            className={
                                                isDM
                                                    ? 'shrink-0 rounded-full bg-hud-accent px-2 text-sm text-hud-accent-ink'
                                                    : 'shrink-0 rounded-full border border-hud-line bg-hud-field px-2 text-sm text-hud-bone'
                                            }
                                        >
                                            {t(
                                                isDM
                                                    ? 'roles.dm'
                                                    : 'roles.player'
                                            )}
                                        </span>
                                    </div>
                                    {campaign.description && (
                                        <p className="text-sm text-hud-muted">
                                            {campaign.description}
                                        </p>
                                    )}
                                    <div className="space-y-1 text-sm text-hud-muted">
                                        <p>
                                            {t('card.level', {
                                                level: campaign.maxLevel,
                                            })}
                                        </p>
                                        <p>
                                            {t('card.players', {
                                                count: campaign.members.filter(
                                                    (m) =>
                                                        m.role ===
                                                        CampaignRole.PLAYER
                                                ).length,
                                            })}
                                        </p>
                                        {isDM && (
                                            <p>
                                                {t('card.inviteCode')}{' '}
                                                <code className="rounded-sm bg-hud-field px-1.5 font-mono text-hud-bone">
                                                    {campaign.inviteCode}
                                                </code>
                                            </p>
                                        )}
                                    </div>
                                    <span className="mt-auto flex min-h-11 items-center justify-center rounded-sm border border-hud-accent bg-hud-field px-4 text-sm font-medium text-hud-ink">
                                        {t('card.continue')}
                                    </span>
                                </div>
                            </Link>
                        </CampaignCard>
                    );
                })}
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
