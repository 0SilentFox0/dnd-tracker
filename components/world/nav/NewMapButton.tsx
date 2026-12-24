'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';

export function NewMapButton({ onClick }: { onClick(): void }) {
    const t = useTranslations('worldEditor.newMap');

    return (
        <HudButton
            className="flex min-h-10 items-center gap-1.5 rounded-sm px-2 py-1 text-left text-base text-hud-ink hover:bg-hud-panel-2"
            onClick={onClick}
        >
            <Plus className="size-4" aria-hidden />
            {t('title')}
        </HudButton>
    );
}
