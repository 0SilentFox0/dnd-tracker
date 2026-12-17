'use client';

import {
    type CSSProperties,
    memo,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';
import { ChevronsRight } from 'lucide-react';

import { Portrait } from '@/components/battle/hud';
import { HudButton, HudIconButton } from '@/components/hud';
import { ROMAN_NUMERALS } from '@/lib/constants/spells';
import { useBattleSceneData, useInitiativeDrag } from '@/lib/hooks/battle';
import {
    useElementSize,
    useFlip,
    useReducedMotion,
} from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { currentRoundQueue, queueKeys } from '@/lib/utils/battle/view';
import { clamp } from '@/lib/utils/common/clamp';

const roman = (n: number) => ROMAN_NUMERALS[n] ?? String(n);

export const InitiativeTrack = memo(function InitiativeTrack({
    onReorder,
    compact = false,
    vertical = false,
    wrap = false,
}: {
    onReorder?: (order: string[]) => void;
    compact?: boolean;
    vertical?: boolean;
    wrap?: boolean;
}) {
    const {
        battle,
        turn: { queue: fullQueue },
        roster: { myParticipants },
        select,
    } = useBattleSceneData();

    const t = useTranslations('battle.initiative');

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
        onReorder
    );

    const currentIndex = queue.findIndex(
        (e) => e.kind !== 'round' && e.current
    );

    const wrapSize = useMemo(() => {
        if (!wrap || trackSize.width <= 0) return 38;

        let slots = 1;

        let row = 0;

        let hasCurrent = false;

        const close = () => {
            slots = Math.max(slots, row + (hasCurrent ? 1 : 0));
            row = 0;
            hasCurrent = false;
        };

        for (const e of queue) {
            if (e.kind === 'round') close();
            else {
                row += 1;
                hasCurrent ||= e.current;
            }
        }

        close();

        const fit = (trackSize.width - 16 - (slots - 1) * 4) / slots - 8;

        return clamp(Math.floor(fit), 16, 38);
    }, [wrap, trackSize.width, queue]);

    const itemSize = (current: boolean) =>
        compact
            ? vertical
                ? current
                    ? 46
                    : 40
                : current
                  ? 24
                  : 19
            : wrap
              ? current
                  ? wrapSize + 6
                  : wrapSize
              : current
                ? 48
                : 38;

    const currentKey = currentIndex < 0 ? null : keys[currentIndex];

    const placed = useRef(false);

    useEffect(() => {
        if (!currentKey) return;

        const first = !placed.current;

        placed.current = true;

        track.current?.querySelector('[data-current]')?.scrollIntoView?.({
            inline: vertical ? 'nearest' : 'center',
            block: vertical ? 'center' : 'nearest',
            behavior: reduceMotion || first ? 'auto' : 'smooth',
        });
    }, [currentKey, reduceMotion, vertical, track]);

    return (
        <div
            ref={track}
            data-tour="battle.initiative"
            onWheel={(e) => {
                if (e.deltaY && !e.shiftKey && !vertical)
                    e.currentTarget.scrollLeft += e.deltaY;
            }}
            className={cn(
                'pointer-events-auto relative flex [scrollbar-width:none]',
                vertical
                    ? 'max-h-full w-fit flex-col items-center gap-1 overflow-x-hidden overflow-y-auto px-0.5 py-1'
                    : wrap
                      ? 'w-full flex-wrap items-center justify-center gap-1 px-2 py-1.5'
                      : 'w-full items-center overflow-x-auto overflow-y-hidden',
                !vertical &&
                    !wrap &&
                    (compact ? 'gap-1 px-1.5 py-0.5' : 'gap-2 px-3 py-1.5')
            )}
        >
            {queue.map((e, i) => {
                if (e.kind === 'round' && wrap)
                    return (
                        <span
                            key="round"
                            data-flip="round"
                            data-round-divider=""
                            aria-hidden
                            className="relative my-2 h-px basis-full bg-white/20"
                        >
                            <span className="hud-sc absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[color-mix(in_srgb,var(--palette-art-shadow)_72%,transparent)] px-1 text-xs text-[var(--hud-ink)]">
                                {roman(e.round)}
                            </span>
                        </span>
                    );

                if (e.kind === 'round')
                    return (
                        <span
                            key="round"
                            data-flip="round"
                            data-round-divider=""
                            className={cn(
                                'relative shrink-0 bg-white/30',
                                vertical
                                    ? 'my-0.5 ml-3 h-px w-9'
                                    : 'mx-0.5 mb-3 h-9 w-px'
                            )}
                        >
                            <span
                                className={cn(
                                    'hud-sc absolute rounded-sm bg-[color-mix(in_srgb,var(--palette-art-shadow)_72%,transparent)] px-1 text-xs text-[var(--hud-ink)]',
                                    vertical
                                        ? 'top-1/2 left-0 -translate-x-full -translate-y-1/2'
                                        : 'top-0 left-1/2 -translate-x-1/2 -translate-y-full'
                                )}
                            >
                                {roman(e.round)}
                            </span>
                        </span>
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
                        onClick={() => select(e.participant.basicInfo.id)}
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
                                size={itemSize(e.current)}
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
            {!onReorder && hasNext && (
                <HudIconButton
                    type="button"
                    data-next-round-toggle=""
                    aria-pressed={showNext}
                    aria-label={t(showNext ? 'hideNextRound' : 'showNextRound')}
                    onClick={() => setShowNext((v) => !v)}
                    className={cn(
                        'flex shrink-0 items-center justify-center rounded-full text-[var(--hud-muted)] hover:text-[var(--ink)]',
                        showNext && 'text-hud-accent-fg'
                    )}
                >
                    <ChevronsRight
                        className={cn(
                            compact ? 'size-3' : 'size-4',
                            showNext && 'rotate-180',
                            vertical && 'rotate-90',
                            vertical && showNext && '-rotate-90'
                        )}
                    />
                </HudIconButton>
            )}
        </div>
    );
});
