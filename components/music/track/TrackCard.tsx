'use client';

import { useTranslations } from 'next-intl';

import { TrackTitleInput } from '../TrackTitleInput';
import { TRACK_DRAG_TYPE, type TrackItemProps } from './track-item';
import { TrackActionButtons } from './TrackActionButtons';
import { TrackMeta } from './TrackMeta';
import { TrackPlayButton } from './TrackPlayButton';

import { trackLabelOf } from '@/lib/utils/audio/playlist-groups';

const STAGGER_MS = 30;

const STAGGER_MAX = 12;

export function TrackCard(props: TrackItemProps) {
    const { track, state, actions } = props;

    const t = useTranslations();

    const label = trackLabelOf(track);

    const prefix = track.title.slice(0, track.title.length - label.length);

    return (
        <li
            draggable
            onDragStart={(e) => {
                e.dataTransfer.setData(TRACK_DRAG_TYPE, track.id);
                e.dataTransfer.effectAllowed = 'copyMove';
            }}
            className="motion-rise min-w-0"
            style={{
                animationDelay: `${Math.min(state.index, STAGGER_MAX) * STAGGER_MS}ms`,
            }}
        >
            <div
                className={
                    state.playing ? 'hud-frame-card-lit' : 'hud-frame-card'
                }
            >
                <div className="flex items-center gap-3">
                    <TrackPlayButton
                        playing={state.playing}
                        onToggle={actions.onToggle}
                        tour={state.index === 0}
                    />
                    <div className="flex min-w-0 flex-1 flex-col">
                        <TrackTitleInput
                            key={label}
                            track={{ title: label }}
                            onRename={(title) => actions.onRename(prefix + title)}
                            className="hud-sc h-10 w-full border-transparent bg-transparent px-1 text-xl shadow-none focus-visible:border-hud-accent focus-visible:bg-hud-field"
                        />
                        <TrackMeta
                            track={track}
                            failed={state.failed}
                            tour={state.tourSource}
                            onDuration={actions.onDuration}
                        />
                    </div>
                    <span
                        aria-hidden
                        className="h-10 w-px shrink-0 bg-hud-faint-deco"
                    />
                    <TrackActionButtons {...props} />
                </div>
                {state.playing && state.progress !== null && (
                    <div
                        role="progressbar"
                        aria-label={t('music.list.progress')}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(state.progress * 100)}
                        className="absolute inset-x-2 -bottom-2 h-1 overflow-hidden rounded-sm bg-hud-field"
                    >
                        <div
                            className="h-full bg-hud-accent"
                            style={{ width: `${state.progress * 100}%` }}
                        />
                    </div>
                )}
            </div>
        </li>
    );
}
