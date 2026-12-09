'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { DraftStatus } from '@/lib/hooks/common';

export function DraftSaveStatus({
    status,
    reload,
}: {
    status: DraftStatus;
    reload: () => void;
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

    return (
        <p
            role="status"
            className={
                status.state === 'error'
                    ? 'border-t border-hud-rule pt-3 text-center text-xs text-hud-danger'
                    : 'border-t border-hud-rule pt-3 text-center text-xs text-hud-muted'
            }
        >
            {status.state === 'error' ? status.error : t(status.state)}
        </p>
    );
}
