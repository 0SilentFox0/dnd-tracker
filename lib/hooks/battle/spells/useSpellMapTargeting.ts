'use client';

import { type Dispatch, useCallback, useEffect, useRef, useState } from 'react';

import { useEscape } from '@/lib/hooks/common';
import {
    spellAimTargets,
    type SpellFlowAction,
    type SpellFlowState,
} from '@/lib/utils/battle/flows';
import type { MapAim, MapPick } from '@/lib/utils/battle/interaction';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellTemplate,
} from '@/types/battle-grid';

export interface MapTargetingContext {
    caster: BattleParticipant | null;
    order: BattleParticipant[];
    map: BattleMapConfig | null;
    rules: Ruleset;
    active: boolean;
    candidates: BattleParticipant[];
    inRange(t: BattleParticipant): boolean;
    filteredOut?(t: BattleParticipant): boolean;
    setMapAim(aim: MapAim | null): void;
    setMapPick(pick: MapPick | null): void;
}

const CELL_TEMPLATE: SpellTemplate = { shape: 'circle', size: 5 };

export interface AimHoverStore {
    get(): GridPoint | null;
    set(cell: GridPoint | null): void;
    subscribe(listener: () => void): () => void;
}

function createAimHoverStore(): AimHoverStore {
    let cell: GridPoint | null = null;

    const listeners = new Set<() => void>();

    return {
        get: () => cell,
        set: (next) => {
            if (next === cell) return;

            cell = next;
            listeners.forEach((l) => l());
        },
        subscribe: (l) => {
            listeners.add(l);

            return () => listeners.delete(l);
        },
    };
}

export function useSpellMapTargeting(
    state: SpellFlowState,
    dispatch: Dispatch<SpellFlowAction>,
    ctx: MapTargetingContext
): AimHoverStore {
    const {
        caster,
        order,
        map,
        rules,
        active,
        candidates,
        inRange,
        filteredOut,
        setMapAim,
        setMapPick,
    } = ctx;

    const aimAt = useRef<(cell: GridPoint) => void>(() => undefined);

    const pickAt = useRef<(id: string) => void>(() => undefined);

    const latest = useRef({ candidates, inRange, filteredOut });

    const [hover] = useState(createAimHoverStore);

    useEffect(() => {
        latest.current = { candidates, inRange, filteredOut };
        aimAt.current = (cell) => {
            if (!map || !caster || !state.pick) return;

            if (state.pick.destination) {
                dispatch({ type: 'SET_CELL', cell });
                dispatch({ type: 'CONFIRM_TARGETS' });

                return;
            }

            const ids = spellAimTargets(
                { map, participants: order, caster, rules },
                state.pick,
                cell
            ).map((p) => p.basicInfo.id);

            dispatch({ type: 'SET_AIM', aim: cell, targetIds: ids });
            // a click within range is the confirmation even if the zone hit nobody
            dispatch({ type: 'CONFIRM_TARGETS' });
        };
        pickAt.current = (id) => {
            const target = order.find((p) => p.basicInfo.id === id);

            if (target && inRange(target))
                dispatch({ type: 'PICK_TARGET', id });
        };
    });

    const onAim = useCallback((cell: GridPoint) => aimAt.current(cell), []);

    const onPick = useCallback((id: string) => pickAt.current(id), []);

    const choosingCell =
        active && !!state.pick?.destination && state.targetIds.length > 0;

    const template = choosingCell
        ? CELL_TEMPLATE
        : active && state.pick?.targetMode === 'template'
          ? state.pick.template
          : undefined;

    const picking =
        active &&
        !choosingCell &&
        !!state.pick &&
        state.pick.targetMode !== 'template';

    const range = choosingCell ? undefined : state.pick?.range;

    const casterId = caster?.basicInfo.id;

    useEffect(() => {
        if (!template || !casterId) return;

        setMapAim({
            template,
            casterId,
            ...(range !== undefined && { range }),
            ...(!choosingCell && state.aim && { aim: state.aim }),
            onAim,
            onHover: hover.set,
        });

        return () => {
            setMapAim(null);
            hover.set(null);
        };
    }, [template, casterId, range, choosingCell, state.aim, onAim, setMapAim, hover]);

    const pickSignature = picking
        ? candidates
              .map((p) => `${p.basicInfo.id}${inRange(p) ? '+' : '-'}`)
              .join(',')
        : '';

    const pickedIds = state.targetIds.join(',');

    useEffect(() => {
        if (!picking || !casterId) return;

        const {
            candidates: list,
            inRange: reach,
            filteredOut,
        } = latest.current;

        setMapPick({
            casterId,
            targets: list.map((p) => ({
                id: p.basicInfo.id,
                reachable: reach(p),
                ...(filteredOut?.(p) && { filteredOut: true }),
            })),
            selectedIds: pickedIds ? pickedIds.split(',') : [],
            onPick,
        });

        return () => setMapPick(null);
    }, [picking, casterId, pickSignature, pickedIds, onPick, setMapPick]);

    useEscape(active, () => dispatch({ type: 'CLOSE' }), {
        target: 'window',
        observe: true,
    });

    return hover;
}
