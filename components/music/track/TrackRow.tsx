'use client';

import { useTranslations } from 'next-intl';

import { TrackTitleInput } from '../TrackTitleInput';
import { TRACK_DRAG_TYPE, type TrackItemProps } from './track-item';
import { TrackActionButtons } from './TrackActionButtons';
import { TrackMeta } from './TrackMeta';
import { TrackPlayButton } from './TrackPlayButton';

import { cn } from '@/lib/utils';

export function TrackRow(props: TrackItemProps) {
    const { track, state, actions } = props;

    const t = useTranslations();

    const first = state.index === 0;

    return (
        <li
            draggable
            onDragStart={(e) => {
                e.dataTransfer.setData(TRACK_DRAG_TYPE, track.id);
                e.dataTransfer.effectAllowed = 'copyMove';
            }}
            className={cn(
                'ds-interactive relative flex min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-hud-panel-2',
                state.playing && 'bg-hud-panel-2'
            )}
        >
            <TrackPlayButton
                playing={state.playing}
                onToggle={actions.onToggle}
                tour={first}
            />
            <TrackTitleInput
                key={track.title}
                track={track}
                onRename={actions.onRename}
                className="h-10 max-w-xs"
            />
            <div className="min-w-0 flex-1">
                <TrackMeta
                    track={track}
                    failed={state.failed}
                    tour={state.tourSource}
                    onDuration={actions.onDuration}
                />
            </div>
            {state.playing && state.progress !== null && (
                <div
                    role="progressbar"
                    aria-label={t('music.list.progress')}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(state.progress * 100)}
                    className="absolute inset-x-2 bottom-0 h-0.5 overflow-hidden rounded-sm bg-hud-field"
                >
                    <div
                        className="h-full bg-hud-accent"
                        style={{ width: `${state.progress * 100}%` }}
                    />
                </div>
            )}
            <TrackActionButtons {...props} />
        </li>
    );
}
