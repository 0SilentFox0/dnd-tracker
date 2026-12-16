import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';

import { HudPill } from '@/components/hud/page';
import { SUBSCRIPTION_HREF } from '@/lib/utils/billing/upsell';

/** Greys out and disables its children when the plan lacks the feature; shows a badge and a link to plans. */
export function FeatureLock({
    locked,
    children,
}: {
    locked: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('billing.lock');

    if (!locked) return <>{children}</>;

    return (
        <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2 text-sm text-hud-muted">
                <HudPill tone="accent" icon={<Lock />}>
                    {t('badge')}
                </HudPill>
                <span>{t('text')}</span>
                <Link
                    href={SUBSCRIPTION_HREF}
                    className="text-hud-accent-fg underline"
                >
                    {t('link')}
                </Link>
            </p>
            <div inert aria-disabled="true" className="space-y-6 opacity-50">
                {children}
            </div>
        </div>
    );
}
