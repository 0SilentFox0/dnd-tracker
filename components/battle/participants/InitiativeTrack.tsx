'use client';

import { type CSSProperties, memo, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronsRight } from 'lucide-react';

import { RoundDivider } from './RoundDivider';

import { Portrait } from '@/components/battle/hud';
import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HudButton, HudIconButton } from '@/components/hud';
import {
    useBattleSceneData,
    useInitiativeDrag,
    useScrollToCurrentChip,
    useWholeChips,
} from '@/lib/hooks/battle';
import {
    useElementSize,
    useFlip,
    useReducedMotion,
} from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    currentRoundQueue,
    portraitFit,
    queueItemSize,
    queueKeys,
    type QueueLayout,
    wrapItemSize,
} from '@/lib/utils/battle/view';

const NextRoundToggle = memo(function NextRoundToggle({
    compact,
    vertical,
    shown,
    onChange,
}: Omit<QueueLayout, 'wrap'> & {
    shown: boolean;
    onChange: (shown: boolean) => void;
}) {
    const t = useTranslations('battle.initiative');

    return (
        <HudIconButton
            type="button"
            data-next-round-toggle=""
            aria-pressed={shown}
            aria-label={t(shown ? 'hideNextRound' : 'showNextRound')}
            onClick={() => onChange(!shown)}
            className={cn(
                'flex shrink-0 items-center justify-center rounded-full text-[var(--hud-muted)] hover:text-[var(--ink)]',
                shown && 'text-hud-accent-fg'
            )}
        >
            <ChevronsRight
                className={cn(
                    compact ? 'size-3' : 'size-4',
                    shown && 'rotate-180',
                    vertical && 'rotate-90',
                    vertical && shown && '-rotate-90'
                )}
            />
        </HudIconButton>
    );
});

function currentKeyOf(
    queue: Parameters<typeof queueKeys>[0],
    keys: ReturnType<typeof queueKeys>
) {
    const index = queue.findIndex((e) => e.kind !== 'round' && e.current);

    return index < 0 ? null : keys[index];
}

/** Inside a grid slot the block decides the direction and the size of the chips */
function useTrackLayout(
    vertical: boolean | undefined,
    compact: boolean | undefined,
    wrap: boolean
) {
    const slot = useHudSlot();

    const column = vertical ?? slot?.flow === 'col';

    const narrow =
        compact ?? (!!slot && (column ? slot.px.w : slot.px.h) < 84);

    return { vertical: column, compact: narrow, wrap } satisfies QueueLayout;
}

export const InitiativeTrack = memo(function InitiativeTrack({
    onReorder,
    compact: compactProp,
    vertical: verticalProp,
    wrap = false,
    copy,
}: {
    onReorder?: (order: string[]) => void;
    compact?: boolean;
    vertical?: boolean;
    wrap?: boolean;
    /** a second track: no drag, and the tour points at the original */
    copy?: boolean;
}) {
    const {
        battle,
        turn: { queue: fullQueue },
        roster: { myParticipants },
        openParticipant: open,
    } = useBattleSceneData();

    const layout = useTrackLayout(verticalProp, compactProp, wrap);

    const { vertical, compact } = layout;

    const slot = useHudSlot();

    const portrait = slot?.portrait
        ? portraitFit(layout, slot.portrait, vertical ? slot.px.w : slot.px.h)
        : 1;

    const [showNext, setShowNext] = useState(false);

    const currentRound = useMemo(
        () => currentRoundQueue(fullQueue),
        [fullQueue]
    );

    const hasNext = fullQueue.length > currentRound.length;

    const queue = onReorder || showNext ? fullQueue : currentRound;

    const mine = new Set(myParticipants.map((p) => p.basicInfo.id));

    const keys = queueKeys(queue);

    const { ref: track, size: trackSize } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const reduceMotion = useReducedMotion();

    useFlip(track, queue);

    const dragProps = useInitiativeDrag(
        (battle.initiativeOrder ?? []).map((p) => p.basicInfo.id),
        copy ? undefined : onReorder
    );

    const wrapSize = useMemo(
        () => wrapItemSize(queue, wrap ? trackSize.width : 0),
        [wrap, trackSize.width, queue]
    );

    const currentKey = currentKeyOf(queue, keys);

    useScrollToCurrentChip(track, currentKey, {
        vertical,
        instant: reduceMotion,
    });

    // in a grid slot the toggle stays outside the scroll box and no portrait is cut
    const fitted = !!slot && !vertical && !wrap;

    useWholeChips(track, fitted, keys.join());

    const toggle = !onReorder && hasNext && (
        <NextRoundToggle
            compact={compact}
            vertical={vertical}
            shown={showNext}
            onChange={setShowNext}
        />
    );

    const list = (
        <div
            ref={track}
            data-tour={copy ? undefined : 'battle.initiative'}
            onWheel={(e) => {
                if (e.deltaY && !e.shiftKey && !vertical)
                    e.currentTarget.scrollLeft += e.deltaY;
            }}
            className={cn(
                'pointer-events-auto relative flex [scrollbar-width:none]',
                vertical
                    ? 'max-h-full min-h-0 w-fit flex-col items-center gap-1 overflow-x-hidden overflow-y-auto px-0.5 py-1'
                    : wrap
                      ? 'w-full flex-wrap items-center justify-center gap-1 px-2 py-1.5'
                      : 'w-full items-center overflow-x-auto overflow-y-hidden',
                !vertical &&
                    !wrap &&
                    (compact ? 'gap-1 px-1.5 py-0.5' : 'gap-2 px-3 py-1.5'),
                fitted && 'min-w-0'
            )}
        >
            {queue.map((e, i) => {
                if (e.kind === 'round')
                    return (
                        <RoundDivider
                            key="round"
                            round={e.round}
                            layout={layout}
                        />
                    );

                return (
                    <HudButton
                        key={keys[i]}
                        data-flip={keys[i]}
                        data-current={e.current ? '' : undefined}
                        data-initiative-chip=""
                        style={{ '--i': i } as CSSProperties}
                        type="button"
                        data-ux-tile
                        onClick={() => open(e.participant.basicInfo.id)}
                        className={cn(
                            'shrink-0',
                            dragProps && 'cursor-grab touch-none'
                        )}
                        {...dragProps?.(e.participant.basicInfo.id)}
                    >
                        <span className="flex flex-col items-center gap-0.5">
                            <Portrait
                                fx="track"
                                key={e.current ? 'current' : 'queued'}
                                className={cn(
                                    e.current &&
                                        'animate-[hud-turn_.6s_ease-out]'
                                )}
                                participant={e.participant}
                                size={Math.round(
                                    queueItemSize(layout, wrapSize, e.current) *
                                        portrait
                                )}
                                current={e.current}
                                marks={{
                                    me:
                                        !e.current &&
                                        mine.has(e.participant.basicInfo.id),
                                    extra: e.kind === 'extra',
                                }}
                            />
                            {e.current && (
                                <small
                                    className={cn(
                                        'hud-sc truncate leading-none font-bold text-[#f3ead2] [text-shadow:0_1px_3px_#000,0_0_2px_#000]',
                                        compact
                                            ? 'max-w-14 text-xs'
                                            : 'max-w-20 text-xs'
                                    )}
                                >
                                    {e.participant.basicInfo.name}
                                </small>
                            )}
                        </span>
                    </HudButton>
                );
            })}
            {wrap && <span aria-hidden className="basis-full" />}
            {!fitted && toggle}
        </div>
    );

    if (!fitted) return list;

    return (
        <div className="pointer-events-auto flex w-full min-w-0 items-center">
            {list}
            {toggle}
        </div>
    );
});
