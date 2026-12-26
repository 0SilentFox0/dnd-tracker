'use client';

import { useEffect, useRef, useState } from 'react';

import { LAYER_EXIT_MS } from '@/lib/constants/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

interface Ghost {
    layer: SlideLayer;
    index: number;
}

interface Track {
    key: string;
    enabled: boolean;
    layers: readonly SlideLayer[];
    ghosts: Ghost[];
}

const exitMs = (l: SlideLayer): number =>
    l.type === 'image'
        ? LAYER_EXIT_MS.image
        : l.type === 'reveal'
          ? LAYER_EXIT_MS.reveal
          : 0;

export function useLayerExits(
    layers: readonly SlideLayer[],
    o: { key: string; enabled: boolean }
): { layers: SlideLayer[]; exiting: ReadonlySet<string> } {
    const { key, enabled } = o;

    const [track, setTrack] = useState<Track>({
        key,
        enabled,
        layers,
        ghosts: [],
    });

    if (
        track.layers !== layers ||
        track.key !== key ||
        track.enabled !== enabled
    ) {
        const ids = new Set(layers.map((l) => l.id));

        const keep = enabled && track.enabled && track.key === key;

        setTrack({
            key,
            enabled,
            layers,
            ghosts: keep
                ? [
                      ...track.ghosts.filter((g) => !ids.has(g.layer.id)),
                      ...track.layers.flatMap((layer, index) =>
                          exitMs(layer) && !ids.has(layer.id)
                              ? [{ layer, index }]
                              : []
                      ),
                  ]
                : [],
        });
    }

    const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

    useEffect(() => {
        const live = new Set(track.ghosts.map((g) => g.layer.id));

        for (const [id, timer] of timers.current)
            if (!live.has(id)) {
                clearTimeout(timer);
                timers.current.delete(id);
            }

        for (const { layer } of track.ghosts) {
            if (timers.current.has(layer.id)) continue;

            timers.current.set(
                layer.id,
                setTimeout(() => {
                    timers.current.delete(layer.id);
                    setTrack((t) => ({
                        ...t,
                        ghosts: t.ghosts.filter(
                            (g) => g.layer.id !== layer.id
                        ),
                    }));
                }, exitMs(layer))
            );
        }
    }, [track.ghosts]);

    useEffect(() => {
        const pending = timers.current;

        return () => {
            for (const timer of pending.values()) clearTimeout(timer);
            pending.clear();
        };
    }, []);

    const ids = new Set(layers.map((l) => l.id));

    const ghosts = track.enabled
        ? track.ghosts.filter((g) => !ids.has(g.layer.id))
        : [];

    if (ghosts.length === 0) return { layers: [...layers], exiting: new Set() };

    const merged = [...layers];

    for (const g of [...ghosts].sort((a, b) => a.index - b.index))
        merged.splice(Math.min(g.index, merged.length), 0, g.layer);

    return {
        layers: merged,
        exiting: new Set(ghosts.map((g) => g.layer.id)),
    };
}
