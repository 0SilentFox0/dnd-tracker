'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { BubbleDmActions } from './BubbleDmActions';

import { HeroStatesPanel } from '@/components/battle/participants/hero/HeroStatesPanel';
import { ParticipantDetails } from '@/components/battle/participants/ParticipantDetails';
import { HUD_GLASS, HudButton } from '@/components/hud';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '@/components/ui/popover';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    revealToken,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useTokenAnchor,
} from '@/lib/hooks/battle';
import { DESKTOP_QUERY, useEscape, useMediaQuery } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { isFallen } from '@/lib/utils/battle/grid';
import { NO_EFFECTS } from '@/lib/utils/battle/view';
import { clamp } from '@/lib/utils/common/clamp';

const onSelectedToken = (target: EventTarget | null, id: string) =>
    target instanceof Element &&
    !!target.closest(`[data-fx-participant="${id}"][data-fx-anchor="map"]`);

const bubbleSide = ({ left, width }: { left: number; width: number }) =>
    typeof window !== 'undefined' && left + width / 2 > window.innerWidth / 2
        ? 'left'
        : 'right';

// leaves the cells next to the token visible
const bubbleGap = (tokenWidth: number) =>
    Math.round(clamp(tokenWidth, 0, 96)) + 10;

export function TokenBubble({ mapBusy = false }: { mapBusy?: boolean }) {
    const t = useTranslations('battle.bubble');

    const {
        battle,
        select,
        effects,
        roster: { hero },
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const { selectedId } = useBattleSceneChrome();

    const desktop = useMediaQuery(DESKTOP_QUERY);

    const participant = selectedId
        ? battle.initiativeOrder?.find((p) => p.basicInfo.id === selectedId)
        : undefined;

    // DM opens fallen tokens too (revive); players never do
    const fallen = !!participant && !isDM && isFallen(participant);

    const blocked = !!intents.mapAim || !!intents.mapPick || mapBusy;

    const open = !!participant && !fallen && !blocked;

    const { attackReady } = intents;

    const anchor = useTokenAnchor(open && desktop ? selectedId : null);

    const [watched, setWatched] = useState<string | null>(null);

    if (!selectedId && watched) setWatched(null);
    else if (anchor && watched !== selectedId) setWatched(selectedId);

    // a token the player has watched and no longer has left their sight
    const lost = !isDM && !!selectedId && anchor === null && watched === selectedId;

    useEffect(() => {
        if (selectedId && (fallen || blocked || lost)) select(null);
    }, [selectedId, fallen, blocked, lost, select]);

    const virtualRef = useMemo(() => {
        if (!anchor) return null;

        const { left, top, width, height } = anchor.box;

        return {
            current: {
                getBoundingClientRect: () =>
                    new DOMRect(left, top, width, height),
            },
        };
    }, [anchor]);

    useEscape(open, () => select(null));

    // a repeat click on the open token closes it; capture beats the map's own click handler
    useEffect(() => {
        if (!open || !selectedId || !anchor || attackReady) return;

        const onClick = (e: MouseEvent) => {
            if (!onSelectedToken(e.target, selectedId)) return;

            e.stopPropagation();

            select(null);
        };

        document.addEventListener('click', onClick, true);

        return () => document.removeEventListener('click', onClick, true);
    }, [open, selectedId, anchor, attackReady, select]);

    if (!open || lost || !participant || !selectedId) return null;

    const isOwnHero = hero?.basicInfo.id === selectedId;

    const body = (
        <div className="flex flex-col gap-3">
            <ParticipantDetails participant={participant} />
            {isDM && !readOnly && <BubbleDmActions participant={participant} />}
            {isOwnHero && (
                <HeroStatesPanel
                    hero={participant}
                    effects={effects.get(selectedId) ?? NO_EFFECTS}
                    round={battle.currentRound}
                />
            )}
        </div>
    );

    const title = t('title', { name: participant.basicInfo.name });

    const close = (o: boolean) => {
        if (!o) select(null);
    };

    if (desktop && anchor === undefined) return null;

    if (!desktop || !anchor || !virtualRef)
        return (
            <ResponsiveDialog
                open
                onOpenChange={close}
                title={title}
                hud
                size="sm"
            >
                {body}
            </ResponsiveDialog>
        );

    return (
        <Popover open onOpenChange={close}>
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
                    if (onSelectedToken(e.target, selectedId))
                        e.preventDefault();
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
                                onClick={() => revealToken(selectedId)}
                                className="h-10 shrink-0 rounded-xl border border-white/20 px-3 text-[var(--ink)]"
                            >
                                {t('toToken')}
                            </HudButton>
                        </div>
                    )}
                    {body}
                </div>
            </PopoverContent>
        </Popover>
    );
}
