'use client';

import { useTranslations } from 'next-intl';
import { Heart, ListMusic, Plus } from 'lucide-react';

import { TRACK_DRAG_TYPE } from './track/track-item';
import { TrackCategoryIcon } from './TrackCategoryIcon';

import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import { HudButton } from '@/components/hud';
import { trackGroupLabel } from '@/lib/utils/audio/playlist-groups';
import {
    scopeKey,
    scopeOfKey,
    type TrackScope,
} from '@/lib/utils/audio/track-view';
import type { TrackPlaylist } from '@/types/media/audio';

export interface MusicRailModel {
    total: number;
    categories: { name: string; count: number }[];
    favoritesCount: number;
    playlists: TrackPlaylist[];
}

export interface MusicRailActions {
    onSelect(scope: TrackScope): void;
    onCreatePlaylist(): void;
    onDropTrack(target: TrackScope, trackId: string): void;
}

const iconClass = 'size-5 shrink-0';

export function MusicRail({
    model,
    selected,
    actions,
}: {
    model: MusicRailModel;
    selected: TrackScope;
    actions: MusicRailActions;
}) {
    const t = useTranslations();

    const items: RailItem[] = [
        ...model.categories.map((c) => ({
            key: `cat:${c.name}`,
            label: trackGroupLabel(t, c.name),
            count: c.count,
            icon: <TrackCategoryIcon name={c.name} className={iconClass} />,
        })),
        {
            key: 'fav',
            label: t('music.rail.favorites'),
            count: model.favoritesCount,
            icon: <Heart aria-hidden className={iconClass} />,
            divider: true,
        },
        {
            key: 'playlists',
            label: t('music.rail.playlists'),
            count: model.playlists.length,
            icon: <ListMusic aria-hidden className={iconClass} />,
            children: model.playlists.map((p) => ({
                key: `pl:${p.id}`,
                label: p.name,
                count: p.trackIds.length,
            })),
        },
    ];

    return (
        <div className="flex flex-col gap-2">
            <GroupRail
                items={items}
                total={model.total}
                selected={scopeKey(selected)}
                onSelect={(key) => key !== 'playlists' && actions.onSelect(scopeOfKey(key))}
                allLabel={t('music.page.railAll')}
                drop={{
                    accepts: (e, key) =>
                        (key.startsWith('cat:') || key.startsWith('pl:')) &&
                        e.dataTransfer.types.includes(TRACK_DRAG_TYPE),
                    onDrop: (key, e) =>
                        actions.onDropTrack(
                            scopeOfKey(key),
                            e.dataTransfer.getData(TRACK_DRAG_TYPE)
                        ),
                }}
            />
            <HudButton
                onClick={actions.onCreatePlaylist}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-start text-base text-hud-muted"
            >
                <Plus aria-hidden className="size-4" />
                {t('music.rail.newPlaylist')}
            </HudButton>
        </div>
    );
}
