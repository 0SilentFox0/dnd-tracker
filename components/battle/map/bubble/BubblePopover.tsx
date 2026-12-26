'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HUD_GLASS, HudButton } from '@/components/hud';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '@/components/ui/popover';
import { revealToken, type useTokenAnchor } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils/common/clamp';

export const onSelectedToken = (target: EventTarget | null, id: string) =>
    target instanceof Element &&
    !!target.closest(`[data-fx-participant="${id}"][data-fx-anchor="map"]`);

const bubbleSide = ({ left, width }: { left: number; width: number }) =>
    typeof window !== 'undefined' && left + width / 2 > window.innerWidth / 2
        ? 'left'
        : 'right';

// leaves the cells next to the token visible
const bubbleGap = (tokenWidth: number) =>
    Math.round(clamp(tokenWidth, 0, 96)) + 10;

interface BubblePopoverProps {
    token: {
        id: string;
        anchor: NonNullable<ReturnType<typeof useTokenAnchor>>;
        virtualRef: ComponentProps<typeof PopoverAnchor>['virtualRef'];
    };
    title: string;
    onOpenChange(open: boolean): void;
    children: ReactNode;
}

/** The bubble beside the token it describes */
export function BubblePopover({
    token: { id, anchor, virtualRef },
    title,
    onOpenChange,
    children,
}: BubblePopoverProps) {
    const t = useTranslations('battle.bubble');

    return (
        <Popover open onOpenChange={onOpenChange}>
            <PopoverAnchor virtualRef={virtualRef} />
            <PopoverContent
                side={bubbleSide(anchor.box)}
                align="start"
                sideOffset={anchor.inView ? bubbleGap(anchor.box.width) : 6}
                collisionPadding={12}
                aria-label={title}
                data-token-bubble
                onOpenAutoFocus={(e) => e.preventDefault()}
                onPointerDownOutside={(e) => {
                    if (onSelectedToken(e.target, id)) e.preventDefault();
                }}
                className="w-[min(380px,92vw)] rounded-xl border-0 bg-transparent p-0 shadow-none"
            >
                <div
                    className={cn(
                        HUD_GLASS,
                        'max-h-[min(70dvh,640px)] overflow-y-auto rounded-xl p-4'
                    )}
                >
                    {!anchor.inView && (
                        <div className="mb-3 flex items-center justify-between gap-2 text-sm text-hud-muted">
                            <span>{t('offscreen')}</span>
                            <HudButton
                                type="button"
                                onClick={() => revealToken(id)}
                                className="h-10 shrink-0 rounded-xl border border-white/20 px-3 text-[var(--ink)]"
                            >
                                {t('toToken')}
                            </HudButton>
                        </div>
                    )}
                    {children}
                </div>
            </PopoverContent>
        </Popover>
    );
}
