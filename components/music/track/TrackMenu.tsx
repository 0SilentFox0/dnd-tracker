'use client';

import { useTranslations } from 'next-intl';
import {
    ArrowLeft,
    ArrowRight,
    ExternalLink,
    ListPlus,
    MoreVertical,
    Trash2,
    X,
} from 'lucide-react';

import type { TrackItemProps } from './track-item';

import { HudIconButton } from '@/components/hud';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { trackLink } from '@/lib/utils/audio/track-link';

export function TrackMenu({
    track,
    state,
    actions,
    playlists,
}: TrackItemProps) {
    const t = useTranslations();

    const href = trackLink(track);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <HudIconButton
                    size="md"
                    tone="muted"
                    aria-label={t('music.card.menu')}
                >
                    <MoreVertical className="size-4" />
                </HudIconButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem
                    disabled={!state.canEarlier}
                    onClick={() => actions.onMove(-1)}
                >
                    <ArrowLeft className="mr-2 size-4" />
                    {t('music.list.earlier')}
                </DropdownMenuItem>
                <DropdownMenuItem
                    disabled={!state.canLater}
                    onClick={() => actions.onMove(1)}
                >
                    <ArrowRight className="mr-2 size-4" />
                    {t('music.list.later')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                        <ListPlus className="mr-2 size-4" />
                        {t('music.card.addToPlaylist')}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent>
                        {playlists.length === 0 && (
                            <DropdownMenuItem disabled>
                                {t('music.card.noPlaylists')}
                            </DropdownMenuItem>
                        )}
                        {playlists.map((p) => (
                            <DropdownMenuItem
                                key={p.id}
                                disabled={p.trackIds.includes(track.id)}
                                onClick={() => actions.onAddToPlaylist(p.id)}
                            >
                                {p.name}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuSubContent>
                </DropdownMenuSub>
                {actions.onRemoveFromPlaylist && (
                    <DropdownMenuItem onClick={actions.onRemoveFromPlaylist}>
                        <X className="mr-2 size-4" />
                        {t('music.card.removeFromPlaylist')}
                    </DropdownMenuItem>
                )}
                {href && (
                    <DropdownMenuItem asChild>
                        <a href={href} target="_blank" rel="noreferrer noopener">
                            <ExternalLink className="mr-2 size-4" />
                            {t('music.card.openSource')}
                        </a>
                    </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={actions.onDelete}>
                    <Trash2 className="mr-2 size-4" />
                    {t('common.actions.delete')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
