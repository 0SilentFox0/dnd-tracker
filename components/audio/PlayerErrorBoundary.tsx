'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { HudButton } from '@/components/hud';

function PlayerFailedNotice({ onRestart }: { onRestart(): void }) {
    const t = useTranslations('music');

    return (
        <p
            role="alert"
            className="mt-2 flex items-center gap-2 text-[var(--enemy)]"
        >
            {t('player.failedTitle')}
            <HudButton
                type="button"
                aria-label={t('player.restartLabel')}
                onClick={onRestart}
                className="underline"
            >
                {t('player.restart')}
            </HudButton>
        </p>
    );
}

export function PlayerErrorBoundary({
    resetKey,
    children,
}: {
    resetKey: string;
    children: ReactNode;
}) {
    return (
        <ErrorBoundary
            resetKey={resetKey}
            fallback={(retry) => <PlayerFailedNotice onRestart={retry} />}
        >
            {children}
        </ErrorBoundary>
    );
}
