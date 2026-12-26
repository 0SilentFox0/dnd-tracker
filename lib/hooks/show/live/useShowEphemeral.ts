'use client';

import { useEffect, useLayoutEffect, useState } from 'react';

import {
    createEphemeralInkStore,
    type EphemeralInkStore,
    type InkEvent,
} from './ephemeral-ink-store';

import type { LiveStroke, ShowEphemeral } from '@/types/media/show-layers';

export interface ShowEphemeralView {
    store: EphemeralInkStore;
    receive(e: ShowEphemeral): void;
    local(e: InkEvent): void;
}

export function useShowEphemeral(
    slideId: string | null,
    storedInk: readonly LiveStroke[] | undefined
): ShowEphemeralView {
    const [view] = useState<ShowEphemeralView>(() => {
        const store = createEphemeralInkStore();

        return { store, receive: store.receive, local: store.local };
    });

    const { store } = view;

    useEffect(() => () => store.dispose(), [store]);

    useLayoutEffect(() => store.setSlide(slideId), [store, slideId]);

    useEffect(() => store.syncStored(storedInk), [store, storedInk]);

    return view;
}
