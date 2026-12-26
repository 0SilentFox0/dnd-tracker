'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { BubbleDmActions } from './BubbleDmActions';
import { BubblePopover, onSelectedToken } from './BubblePopover';

import { HeroStatesPanel } from '@/components/battle/participants/hero/HeroStatesPanel';
import { ParticipantDetails } from '@/components/battle/participants/ParticipantDetails';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useTokenAnchor,
} from '@/lib/hooks/battle';
import { DESKTOP_QUERY, useEscape, useMediaQuery } from '@/lib/hooks/common';
import { isFallen } from '@/lib/utils/battle/grid';
import { NO_EFFECTS } from '@/lib/utils/battle/view';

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
    const lost =
        !isDM && !!selectedId && anchor === null && watched === selectedId;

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
        <BubblePopover
            token={{ id: selectedId, anchor, virtualRef }}
            title={title}
            onOpenChange={close}
        >
            {body}
        </BubblePopover>
    );
}
