import Link from 'next/link';
import { Compass, Plus } from 'lucide-react';

import { JoinCampaignDialog } from '@/components/campaigns/join/JoinCampaignDialog';
import { Button } from '@/components/ui/button';
import type { Translator } from '@/lib/i18n/translate/translator';
import { SUBSCRIPTION_HREF } from '@/lib/utils/billing/upsell';

export function CampaignsHeader({
    limit,
    limitText,
    t,
}: {
    limit: { allowed: boolean; billing: boolean };
    limitText: string;
    t: Translator;
}) {
    return (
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
                {limit.allowed ? (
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
    );
}
