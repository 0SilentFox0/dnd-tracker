'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { DraftStatus } from '@/lib/hooks/common';

export function DraftSaveStatus({
    status,
    reload,
    retry,
}: {
    status: DraftStatus;
    reload: () => void;
    /** A button that saves now after a failed write */
    retry?: () => void;
}) {
    const t = useTranslations('richPage.draft');

    if (status.readOnly) return null;

    if (status.state === 'conflict')
        return (
            <div
                role="alert"
                className="flex flex-wrap items-center gap-3 rounded-lg border border-hud-danger p-3 text-sm text-hud-danger"
            >
                <span className="min-w-0 flex-1 font-medium">{t('conflict')}</span>
                <HudButton
                    className="rounded-lg border border-hud-danger px-3 py-1.5"
                    onClick={reload}
                >
                    {t('reload')}
                </HudButton>
            </div>
        );

    if (status.state === 'error' && retry)
        return (
            <div
                role="alert"
                className="flex flex-wrap items-center gap-3 rounded-lg border border-hud-danger p-3 text-sm text-hud-danger"
            >
                <span className="min-w-0 flex-1 font-medium">{status.error}</span>
                <HudButton
                    className="rounded-lg border border-hud-danger px-3 py-1.5"
                    onClick={retry}
                >
                    {t('retry')}
                </HudButton>
            </div>
        );

    return (
        <p
            role="status"
            className={
                status.state === 'error'
                    ? 'border-t border-hud-rule pt-3 text-center text-sm text-hud-danger'
                    : 'border-t border-hud-rule pt-3 text-center text-sm text-hud-muted'
            }
        >
            {status.state === 'error' ? status.error : t(status.state)}
        </p>
    );
}
