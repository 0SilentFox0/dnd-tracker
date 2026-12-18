'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';

export function NewMapButton({ onClick }: { onClick(): void }) {
    const t = useTranslations('world.newMap');

    return (
        <HudButton
            className="flex items-center gap-1 rounded-sm px-2 py-1 text-left text-sm text-hud-ink hover:bg-white/10"
            onClick={onClick}
        >
            <Plus className="size-4" aria-hidden />
            {t('title')}
        </HudButton>
    );
}
