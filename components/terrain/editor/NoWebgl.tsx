'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

export function NoWebgl({ onClose }: { onClose(): void }) {
    const t = useTranslations('terrain');

    return (
        <div
            role="alert"
            className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
        >
            <h2 className="text-xl text-hud-ink">{t('noWebgl.title')}</h2>
            <p className="max-w-md text-hud-muted">{t('noWebgl.description')}</p>
            <Button variant="outline" onClick={onClose}>
                {t('editor.cancel')}
            </Button>
        </div>
    );
}
