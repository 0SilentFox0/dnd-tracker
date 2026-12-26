'use client';

import { useCallback } from 'react';

import { AudioDockBar } from './AudioDockBar';
import { AudioDockFloating } from './AudioDockFloating';
import { AudioDockHost } from './AudioDockHost';
import { PlayerErrorBoundary } from './PlayerErrorBoundary';
import { YoutubePlayer } from './YoutubePlayer';

import { useDockExpansion, usePlayerAudio } from '@/lib/hooks/audio';

export function AudioDock({
    placement,
    collapseOn = null,
    collapseTick = 0,
    defaultExpanded,
    video = true,
    unlock = true,
}: {
    // bar: a chip inside a framed strip, the panel drops below; hidden: the YouTube host only;
    // standby: hidden until the player needs a tap
    placement: 'corner' | 'strip' | 'inline' | 'bar' | 'hidden' | 'standby';
    collapseOn?: string | null;
    collapseTick?: number;
    defaultExpanded?: boolean;
    video?: boolean;
    unlock?: boolean;
}) {
    const {
        state,
        sound,
        dm,
        prefs,
        youtube: { needsTap },
    } = usePlayerAudio();

    const dock = useDockExpansion({
        collapseOn,
        collapseTick,
        defaultExpanded,
        corner: placement === 'corner',
    });

    const expansion = {
        expanded: placement === 'inline' || dock.expanded,
        set: dock.set,
    };

    const showVideo = prefs.video.set;

    const setExpanded = dock.set;

    const onNeedsTap = useCallback(() => {
        showVideo(true);
        setExpanded(true);
    }, [showVideo, setExpanded]);

    const track = state?.track ?? null;

    if (!track && !dm) return null;

    const youtubeId =
        video && sound.unlocked && track?.kind === 'youtube'
            ? track.youtubeId
            : null;

    const youtube = youtubeId && (
        <PlayerErrorBoundary resetKey={youtubeId}>
            <YoutubePlayer videoId={youtubeId} onNeedsTap={onNeedsTap} />
        </PlayerErrorBoundary>
    );

    if (placement === 'hidden' || placement === 'standby')
        return youtube ? (
            <AudioDockHost
                surfaced={placement === 'standby' && needsTap}
                youtube={youtube}
            />
        ) : null;

    const view = {
        track: track && {
            title: track.title,
            locked: !sound.unlocked,
        },
        expansion,
    };

    if (placement === 'bar')
        return <AudioDockBar {...view} youtube={youtube} />;

    return (
        <AudioDockFloating
            {...view}
            placement={placement}
            options={{ video, unlock }}
            youtube={youtube}
        />
    );
}
