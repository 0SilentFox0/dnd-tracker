'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { useLocationPageDraft } from '@/lib/hooks/world';

type Draft = ReturnType<typeof useLocationPageDraft>;

export function LocationSaveStatus({
    status,
    reload,
}: {
    status: Draft['status'];
    reload: () => void;
}) {
    const t = useTranslations('world.location.draft');

    if (status.readOnly) return null;

    if (status.state === 'conflict')
        return (
            <div
                role="alert"
                className="flex items-center gap-2 text-xs text-hud-danger"
            >
                <span className="min-w-0 flex-1">{t('conflict')}</span>
                <HudButton
                    className="rounded-lg border border-hud-rule px-2 py-1"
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
