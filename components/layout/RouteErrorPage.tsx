'use client';

import { startTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { CrashState } from '@/components/common/states/CrashState';
import { HudPage, HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { campaignIdFromPath } from '@/lib/utils/campaigns/notice';

interface RouteErrorProps {
    error: Error & { digest?: string };
    reset: () => void;
}

export function RouteErrorPage({ error, reset }: RouteErrorProps) {
    const t = useTranslations('common');

    const router = useRouter();

    const pathname = usePathname();

    const campaignId = campaignIdFromPath(pathname);

    const campaignHref = campaignId ? `/campaigns/${campaignId}` : null;

    // reset alone re-renders the failed server payload, so the segment is fetched again first
    const retry = () =>
        startTransition(() => {
            router.refresh();
            reset();
        });

    return (
        <HudPage width="narrow">
            <HudPanel>
                <CrashState
                    texts={{
                        title: t('states.error'),
                        retry: t('states.retry'),
                    }}
                    digest={error.digest}
                    onRetry={retry}
                >
                    {campaignHref && pathname !== campaignHref && (
                        <Button asChild variant="outline">
                            <Link href={campaignHref}>
                                {t('notFound.campaign')}
                            </Link>
                        </Button>
                    )}
                    <Button asChild variant="outline">
                        <Link href="/campaigns">{t('notFound.campaigns')}</Link>
                    </Button>
                </CrashState>
            </HudPanel>
        </HudPage>
    );
}
