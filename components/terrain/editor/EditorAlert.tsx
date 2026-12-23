'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useConfirm } from '@/lib/hooks/common';

export function EditorAlert({ conflict, bakeFailed, onOverwrite, onRetryBake }: {
    conflict: boolean;
    bakeFailed: boolean;
    onOverwrite(): void;
    onRetryBake(): void;
}) {
    const t = useTranslations('terrain');

    const confirm = useConfirm();

    const overwrite = async () => {
        const ok = await confirm({
            title: t('editor.overwrite.title'),
            description: t('editor.overwrite.body'),
            confirmLabel: t('editor.overwrite.confirm'),
            destructive: true,
        });

        if (ok) onOverwrite();
    };

    return (
        <div role="alert" className="flex flex-wrap items-center gap-3 bg-hud-panel px-3 py-2 text-sm text-hud-crimson-fg">
            <span>{conflict ? t('errors.conflict') : bakeFailed ? t('errors.bakeFailed') : t('errors.saveFailed')}</span>
            {conflict && (
                <>
                    <Button size="sm" variant="outline" onClick={() => void overwrite()}>
                        {t('editor.overwrite.button')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
                        {t('editor.reload')}
                    </Button>
                </>
            )}
            {bakeFailed && !conflict && (
                <Button size="sm" variant="outline" onClick={onRetryBake}>
                    {t('editor.retryBake')}
                </Button>
            )}
        </div>
    );
}
