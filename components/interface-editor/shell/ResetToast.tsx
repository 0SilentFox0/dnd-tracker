'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { Button } from '@/components/ui/button';

/** The message after a full reset, with the way back */
export function ResetToast({
    onUndo,
    onDismiss,
}: {
    onUndo(): void;
    onDismiss(): void;
}) {
    const t = useTranslations('battleInterface.editor');

    return (
        <div
            role="status"
            className="ds-panel fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 border border-hud-accent px-3 py-2 text-sm text-hud-ink"
        >
            {t('resetDone')}
            <Button
                size="sm"
                onClick={() => {
                    onUndo();
                    onDismiss();
                }}
            >
                {t('undoReset')}
            </Button>
            <HudIconButton title={t('dismiss')} onClick={onDismiss}>
                <X className="size-4" aria-hidden />
            </HudIconButton>
        </div>
    );
}
