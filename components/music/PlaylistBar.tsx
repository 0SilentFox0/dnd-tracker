'use client';

import { useTranslations } from 'next-intl';
import { Pencil, Trash2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';

export function PlaylistBar({
    name,
    actions,
}: {
    name: string;
    actions: { onRename(): void; onDelete(): void };
}) {
    const t = useTranslations('music.playlists');

    return (
        <div className="flex items-center gap-2">
            <h2 className="hud-sc min-w-0 flex-1 truncate text-lg text-hud-ink">
                {name}
            </h2>
            <HudIconButton
                size="md"
                tone="muted"
                aria-label={t('rename')}
                onClick={actions.onRename}
            >
                <Pencil className="size-4" />
            </HudIconButton>
            <HudIconButton
                size="md"
                tone="danger"
                aria-label={t('delete')}
                onClick={actions.onDelete}
            >
                <Trash2 className="size-4" />
            </HudIconButton>
        </div>
    );
}
