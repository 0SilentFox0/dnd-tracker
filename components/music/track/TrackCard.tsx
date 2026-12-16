'use client';

import { useTranslations } from 'next-intl';

import { TrackTitleInput } from '../TrackTitleInput';
import { TRACK_DRAG_TYPE, type TrackItemProps } from './track-item';
import { TrackActionButtons } from './TrackActionButtons';
import { TrackMeta } from './TrackMeta';
import { TrackPlayButton } from './TrackPlayButton';

import { HudCard } from '@/components/hud/page';

const STAGGER_MS = 30;

const STAGGER_MAX = 12;

export function TrackCard(props: TrackItemProps) {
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
            className="motion-rise min-w-0"
            style={{
                animationDelay: `${Math.min(state.index, STAGGER_MAX) * STAGGER_MS}ms`,
            }}
        >
            <HudCard
                tone={state.playing ? 'active' : 'default'}
                className="flex h-full flex-col gap-2 p-3"
            >
                <div className="flex items-center gap-3">
                    <TrackPlayButton
                        playing={state.playing}
                        onToggle={actions.onToggle}
                        tour={first}
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <TrackTitleInput
                            key={track.title}
                            track={track}
                            onRename={actions.onRename}
                            className="h-10 w-full"
                        />
                        <TrackMeta
                            track={track}
                            failed={state.failed}
                            tour={state.tourSource}
                            onDuration={actions.onDuration}
                        />
                    </div>
                    <TrackActionButtons {...props} />
                </div>
                {state.playing && state.progress !== null && (
                    <div
                        role="progressbar"
                        aria-label={t('music.list.progress')}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(state.progress * 100)}
                        className="h-1 overflow-hidden rounded-sm bg-hud-field"
                    >
                        <div
                            className="h-full bg-hud-accent"
                            style={{ width: `${state.progress * 100}%` }}
                        />
                    </div>
                )}
            </HudCard>
        </li>
    );
}
