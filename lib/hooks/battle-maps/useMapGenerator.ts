'use client';

import { useMemo, useReducer } from 'react';

import {
    availableSites,
    GEN_DEFAULT_DIMS,
    GEN_DEFAULTS,
    GEN_SIDE,
    GEN_SITES,
    generateOpenMap,
    type GenIssue,
    type GenParams,
    type GenSite,
    normalizeGenParams,
    validateGenParams,
} from '@/lib/utils/battle/map-art/generate';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { clamp } from '@/lib/utils/common/clamp';
import { seedFrom } from '@/lib/utils/common/rng';
import type { MapArtScene } from '@/types/battle-map';

interface GeneratorDraft {
    scene: MapArtScene | null;
    revision: number;
    issues: GenIssue[];
}

type Side = Partial<Pick<MapDims, 'cols' | 'rows'>>;

interface State {
    params: GenParams;
    dims: MapDims;
    revision: number;
}

type Action =
    | { type: 'patch'; patch: Partial<Omit<GenParams, 'seed'>> }
    | { type: 'seed'; seed: number }
    | { type: 'dims'; side: Side };

const sameParams = (a: GenParams, b: GenParams) =>
    (Object.keys(a) as (keyof GenParams)[]).every((k) => a[k] === b[k]);

function reducer(state: State, action: Action): State {
    const revision = state.revision + 1;

    switch (action.type) {
        case 'patch': {
            const { patch } = action;

            const params = normalizeGenParams({
                ...state.params,
                ...patch,
                ...(patch.site === 'village' &&
                    patch.road === undefined && { road: true }),
            });

            return sameParams(params, state.params)
                ? state
                : { ...state, revision, params };
        }
        case 'seed':
            return {
                ...state,
                revision,
                params: { ...state.params, seed: action.seed >>> 0 },
            };
        case 'dims':
            return {
                ...state,
                revision,
                dims: { ...state.dims, ...action.side },
            };
    }
}

const clampSide = (n: number) => clamp(n, GEN_SIDE.min, GEN_SIDE.max);

export function useMapGenerator({
    fixedDims,
    initialDims,
    enabled = true,
}: {
    fixedDims?: MapDims;
    initialDims?: Pick<MapDims, 'cols' | 'rows'>;
    enabled?: boolean;
} = {}) {
    const [state, dispatch] = useReducer(reducer, undefined, () => ({
        params: { ...GEN_DEFAULTS, seed: seedFrom(Math.random) },
        dims: initialDims
            ? {
                  ...GEN_DEFAULT_DIMS,
                  cols: clampSide(initialDims.cols),
                  rows: clampSide(initialDims.rows),
              }
            : GEN_DEFAULT_DIMS,
        revision: 0,
    }));

    const { params, revision } = state;

    const { cols, rows, gridType } = fixedDims ?? state.dims;

    const editable = !fixedDims;

    const dims = useMemo<MapDims>(
        () => ({ cols, rows, gridType }),
        [cols, rows, gridType]
    );

    const result = useMemo(() => {
        const issues = validateGenParams(params, dims);

        return {
            issues,
            scene:
                enabled && !issues.length
                    ? generateOpenMap(params, dims)
                    : null,
        };
    }, [params, dims, enabled]);

    const { biome } = params;

    const sites = useMemo(() => {
        const open = availableSites({ biome, road: true });

        return Object.fromEntries(
            GEN_SITES.map((s) => [s, open.includes(s)])
        ) as Record<GenSite, boolean>;
    }, [biome]);

    const actions = useMemo(
        () => ({
            patch: (patch: Partial<Omit<GenParams, 'seed'>>) =>
                dispatch({ type: 'patch', patch }),
            setSeed: (seed: number) => dispatch({ type: 'seed', seed }),
            setDims: (side: Side) => {
                if (editable) dispatch({ type: 'dims', side });
            },
            regenerate: () =>
                dispatch({ type: 'seed', seed: seedFrom(Math.random) }),
        }),
        [editable]
    );

    return useMemo(
        () => ({
            params,
            size: { dims, editable },
            sites,
            draft: { ...result, revision } satisfies GeneratorDraft,
            actions,
        }),
        [params, dims, editable, sites, result, revision, actions]
    );
}

export type MapGenerator = ReturnType<typeof useMapGenerator>;
