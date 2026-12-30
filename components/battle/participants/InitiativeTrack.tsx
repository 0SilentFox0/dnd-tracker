'use client';

import { memo, useMemo, useState, type WheelEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronsRight } from 'lucide-react';

import { InitiativeChip } from './InitiativeChip';
import { RoundDivider } from './RoundDivider';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HudIconButton } from '@/components/hud';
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

function scrollSideways(e: WheelEvent<HTMLDivElement>) {
    if (e.deltaY && !e.shiftKey) e.currentTarget.scrollLeft += e.deltaY;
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
            onWheel={vertical ? undefined : scrollSideways}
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
                fitted &&
                    'min-w-0 [&>[data-cut]:not(:focus-within)]:pointer-events-none [&>[data-cut]:not(:focus-within)]:opacity-0'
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
                    <InitiativeChip
                        key={keys[i]}
                        entry={e}
                        place={{ flip: keys[i], index: i }}
                        look={{
                            layout,
                            wrapSize,
                            portrait,
                            me:
                                !e.current &&
                                mine.has(e.participant.basicInfo.id),
                        }}
                        drag={dragProps?.(e.participant.basicInfo.id)}
                        onOpen={open}
                    />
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
