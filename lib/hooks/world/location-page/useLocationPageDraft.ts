'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { enemyPageKeys, locationPageKeys } from '../keys';

import { ApiError } from '@/lib/api/client';
import {
    getEnemyPage,
    getLocationPage,
    saveEnemyPage,
    saveLocationPage,
} from '@/lib/api/world';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/world';
import type {
    LocationPage,
    LocationPageResponse,
} from '@/types/world-location';

export type LocationDraftState =
    | 'saved'
    | 'dirty'
    | 'saving'
    | 'error'
    | 'conflict';

export type LocationDraftValues = Pick<
    LocationPage,
    | 'bannerUrl'
    | 'kind'
    | 'lore'
    | 'facts'
    | 'inside'
    | 'gallery'
    | 'battleIds'
    | 'trackIds'
>;

type DraftRef = {
    values: LocationDraftValues;
    pending: Partial<LocationDraftValues>;
    version: number;
    conflict: boolean;
    inFlight: Promise<void> | null;
    timer: ReturnType<typeof setTimeout> | null;
};

const pick = (page: LocationPageResponse['page']): LocationDraftValues => ({
    bannerUrl: page.bannerUrl,
    kind: page.kind,
    lore: page.lore,
    facts: page.facts,
    inside: page.inside,
    gallery: page.gallery,
    battleIds: 'battleIds' in page ? page.battleIds : [],
    trackIds: 'trackIds' in page ? page.trackIds : [],
});

const hasPending = (r: DraftRef) => Object.keys(r.pending).length > 0;

async function settle(r: DraftRef) {
    if (r.timer) clearTimeout(r.timer);

    r.timer = null;

    while (r.inFlight) await r.inFlight;
}

export function useLocationPageDraft({
    campaignId,
    markerId,
    enemy = false,
    response,
}: {
    campaignId: string;
    markerId: string;
    enemy?: boolean;
    response: LocationPageResponse;
}) {
    const read = enemy ? getEnemyPage : getLocationPage;

    const write = enemy ? saveEnemyPage : saveLocationPage;

    const keyOf = useCallback(
        () =>
            enemy
                ? enemyPageKeys.detail(campaignId, markerId)
                : locationPageKeys.detail(campaignId, markerId),
        [enemy, campaignId, markerId]
    );

    const queryClient = useQueryClient();

    const t = useTranslations('world.location.draft');

    const tRef = useRef(t);

    useEffect(() => {
        tRef.current = t;
    });

    const readOnly = !response.canEdit;

    const [values, setValues] = useState(() => pick(response.page));

    const [state, setState] = useState<LocationDraftState>('saved');

    const [error, setError] = useState<string | null>(null);

    const ref = useRef<DraftRef>({
        values,
        pending: {},
        version: response.page.version,
        conflict: false,
        inFlight: null,
        timer: null,
    });

    const save = useCallback(async () => {
        const r = ref.current;

        const sent = r.pending;

        r.pending = {};
        setError(null);
        setState('saving');

        try {
            const saved = await write(campaignId, markerId, {
                expectedVersion: r.version,
                ...sent,
            });

            r.version = saved.page.version;
            queryClient.setQueryData<LocationPageResponse>(
                keyOf(),
                (old) => (old ? { ...old, ...saved } : old)
            );
            setState(hasPending(r) ? 'dirty' : 'saved');
        } catch (e) {
            r.pending = { ...sent, ...r.pending };

            if (e instanceof ApiError && e.status === 409) {
                r.conflict = true;
                setState('conflict');

                return;
            }

            setError(
                e instanceof ApiError && (e.status === 400 || e.status === 413)
                    ? e.message
                    : tRef.current('notSaved')
            );
            setState('error');
        }
    }, [campaignId, markerId, write, keyOf, queryClient]);

    const flush = useCallback(async (): Promise<boolean> => {
        const r = ref.current;

        await settle(r);

        if (hasPending(r) && !r.conflict) {
            r.inFlight = save().finally(() => {
                r.inFlight = null;
            });
            await r.inFlight;
        }

        return !hasPending(r) && !r.conflict;
    }, [save]);

    const edit = useCallback(
        (patch: Partial<LocationDraftValues>) => {
            const r = ref.current;

            if (readOnly) return;

            r.values = { ...r.values, ...patch };
            r.pending = { ...r.pending, ...patch };
            setValues(r.values);

            if (r.conflict) return;

            setState('dirty');

            if (r.timer) clearTimeout(r.timer);

            r.timer = setTimeout(() => void flush(), LOCATION_AUTOSAVE_MS);
        },
        [readOnly, flush]
    );

    const reload = useCallback(async () => {
        const r = ref.current;

        await settle(r);

        try {
            const fresh = await read(campaignId, markerId);

            queryClient.setQueryData(keyOf(), fresh);
            r.values = pick(fresh.page);
            r.pending = {};
            r.version = fresh.page.version;
            r.conflict = false;
            setValues(r.values);
            setError(null);
            setState('saved');
        } catch {
            setError(tRef.current('reloadFailed'));
        }
    }, [campaignId, markerId, read, keyOf, queryClient]);

    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => {
            if (hasPending(ref.current) || ref.current.inFlight)
                e.preventDefault();
        };

        window.addEventListener('beforeunload', warn);

        return () => {
            window.removeEventListener('beforeunload', warn);
            void flush();
        };
    }, [flush]);

    return {
        values,
        edit,
        status: { state, error, readOnly },
        actions: { flush, reload },
    };
}
