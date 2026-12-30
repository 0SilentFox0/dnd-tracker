'use client';

import type { CSSProperties } from 'react';

import { Portrait } from '@/components/battle/hud';
import { HudButton } from '@/components/hud';
import type { useInitiativeDrag } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
import {
    type QueueEntry,
    queueItemSize,
    type QueueLayout,
} from '@/lib/utils/battle/view';

export function InitiativeChip({
    entry: e,
    place,
    look: { layout, wrapSize, portrait, me },
    drag,
    onOpen,
}: {
    entry: Exclude<QueueEntry, { kind: 'round' }>;
    place: { flip: string; index: number };
    look: {
        layout: QueueLayout;
        wrapSize: Parameters<typeof queueItemSize>[1];
        /** how much larger the portraits are drawn */
        portrait: number;
        me: boolean;
    };
    /** pointer handlers of a track that reorders */
    drag?: ReturnType<
        NonNullable<ReturnType<typeof useInitiativeDrag>>
    >;
    onOpen(id: string): void;
}) {
    return (
        <HudButton
            data-flip={place.flip}
            data-current={e.current ? '' : undefined}
            data-initiative-chip=""
            style={{ '--i': place.index } as CSSProperties}
            type="button"
            data-ux-tile
            onClick={() => onOpen(e.participant.basicInfo.id)}
            className={cn('shrink-0', drag && 'cursor-grab touch-none')}
            {...drag}
        >
            <span className="flex flex-col items-center gap-0.5">
                <Portrait
                    fx="track"
                    key={e.current ? 'current' : 'queued'}
                    className={cn(
                        e.current && 'animate-[hud-turn_.6s_ease-out]'
                    )}
                    participant={e.participant}
                    size={Math.round(
                        queueItemSize(layout, wrapSize, e.current) * portrait
                    )}
                    current={e.current}
                    marks={{ me, extra: e.kind === 'extra' }}
                />
                {e.current && (
                    <small
                        className={cn(
                            'hud-sc truncate leading-none font-bold text-[#f3ead2] [text-shadow:0_1px_3px_#000,0_0_2px_#000]',
                            layout.compact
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
}
