'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

export function EditorAlert({ conflict, bakeFailed, onRetryBake }: {
    conflict: boolean;
    bakeFailed: boolean;
    onRetryBake(): void;
}) {
    const t = useTranslations('terrain');

    return (
        <div role="alert" className="flex items-center gap-3 bg-hud-panel px-3 py-2 text-sm text-hud-crimson-fg">
            <span>{conflict ? t('errors.conflict') : bakeFailed ? t('errors.bakeFailed') : t('errors.saveFailed')}</span>
            {conflict && (
                <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
                    {t('editor.reload')}
                </Button>
            )}
            {bakeFailed && !conflict && (
                <Button size="sm" variant="outline" onClick={onRetryBake}>
                    {t('editor.retryBake')}
                </Button>
            )}
        </div>
    );
}
