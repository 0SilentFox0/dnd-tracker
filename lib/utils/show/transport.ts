import { stepIndex } from './slide-nav';

import type { ShowState, SlideDeck } from '@/types/media/show';

export interface TransportState {
    counter: string;
    curtain: boolean;
    disabled: { prev: boolean; next: boolean; curtain: boolean; end: boolean };
}

export function transportState(
    show: ShowState | null,
    deck: SlideDeck | undefined,
    pending: boolean
): TransportState {
    const running = !!show?.deckId;

    const at =
        deck && show?.slide
            ? deck.slides.findIndex((s) => s.id === show.slide?.id)
            : -1;

    const edge = (dir: -1 | 1) =>
        !!deck && at >= 0 && stepIndex(deck.slides, at, dir) === at;

    return {
        counter: at >= 0 ? `${at + 1}/${deck?.slides.length}` : '—',
        curtain: !!show?.curtain,
        disabled: {
            prev: !running || pending || edge(-1),
            next: !running || pending || edge(1),
            curtain: pending,
            end: pending || (!running && !show?.battle && !show?.world),
        },
    };
}
