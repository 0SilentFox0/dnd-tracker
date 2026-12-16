'use client';

import { useTranslations } from 'next-intl';
import { Music, Pencil, Trash2 } from 'lucide-react';

import { TrackSectionHeader } from './track/TrackSectionHeader';

import { HudIconButton } from '@/components/hud';

export function PlaylistBar({
    name,
    count,
    actions,
}: {
    name: string;
    count: number;
    actions: { onRename(): void; onDelete(): void };
}) {
    const t = useTranslations('music.playlists');

    return (
        <TrackSectionHeader
            icon={<Music className="size-6" />}
            title={name}
            count={count}
            trailing={
                <div className="flex items-center gap-1">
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
            }
        />
    );
}
