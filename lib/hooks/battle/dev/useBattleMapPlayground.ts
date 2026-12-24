'use client';

import { useCallback, useMemo, useState } from 'react';

import { playgroundCellClick } from '@/lib/hooks/battle/dev/playground-click';
import {
    type BattleMapPlaygroundLogEntry,
    type BattleMapPlaygroundMode,
    type BattleMapPlaygroundSnapshot,
    DEMO_TERRAIN,
    initial,
    LOG_LIMIT,
} from '@/lib/hooks/battle/dev/playground-demo';
import { usePlaygroundView } from '@/lib/hooks/battle/dev/usePlaygroundView';

export type {
    BattleMapPlaygroundLogEntry,
    BattleMapPlaygroundLogKey,
    BattleMapPlaygroundMode,
    BattleMapPlaygroundSnapshot,
} from '@/lib/hooks/battle/dev/playground-demo';

import {
    CombatStatus,
    DEFAULT_BATTLE_MAP,
    MAZE_MARK_SYMBOLS,
} from '@/lib/constants/battle';
import { marginCells, placeParticipants } from '@/lib/utils/battle/grid';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapActions,
    BattleMapConfig,
    GridPoint,
    MazeMarkSymbol,
} from '@/types/battle-grid';

export function useBattleMapPlayground(
    snapshot: BattleMapPlaygroundSnapshot = {}
) {
    const authored = useMemo(() => {
        const map = snapshot.map ?? {
            ...DEFAULT_BATTLE_MAP,
            terrain: DEMO_TERRAIN,
        };

        return {
            map,
            participants: snapshot.participants?.length
                ? snapshot.participants
                : initial(map),
        };
    }, [snapshot.map, snapshot.participants]);

    const [map, setMapState] = useState<BattleMapConfig>(authored.map);

    const [participants, setParticipants] = useState<BattleParticipant[]>(
        authored.participants
    );

    const [activeId, setActiveId] = useState<string>(
        () => participants[0].basicInfo.id
    );

    const [mode, setMode] = useState<BattleMapPlaygroundMode>('move');

    const [mazeMarkSymbol, setMazeMarkSymbol] = useState<MazeMarkSymbol>(
        MAZE_MARK_SYMBOLS[0]
    );

    const [hover, setHover] = useState<GridPoint | null>(null);

    const [log, setLog] = useState<BattleMapPlaygroundLogEntry[]>([]);

    const active =
        participants.find((p) => p.basicInfo.id === activeId) ??
        participants[0];

    const [aim, setAim] = useState<GridPoint | null>(null);

    const { view, marks, costs, mapAim } = usePlaygroundView({
        map,
        participants,
        active,
        activeId,
        mode,
        hover,
        aim,
    });

    const pushLog = useCallback(
        (entry: BattleMapPlaygroundLogEntry) =>
            setLog((prev) => [entry, ...prev].slice(0, LOG_LIMIT)),
        []
    );

    const [margin, setMarginState] = useState(0);

    const setMap = useCallback(
        (raw: BattleMapConfig) => {
            const next = { ...raw, blocked: marginCells(raw, margin) };

            setMapState((prev) => {
                if (next.cols !== prev.cols || next.rows !== prev.rows)
                    setParticipants(initial(next));

                return next;
            });
        },
        [margin]
    );

    const setMargin = useCallback(
        (n: number) => {
            const value = clamp(Math.round(n) || 0, 0, 5);

            const next = { ...map, blocked: marginCells(map, value) };

            setMarginState(value);
            setMapState(next);
            setParticipants((prev) => placeParticipants(next, prev));
        },
        [map]
    );

    const onCellClick = useCallback(
        (p: GridPoint) =>
            playgroundCellClick(
                {
                    mode,
                    marks,
                    costs,
                    activeId,
                    active,
                    participants,
                    map,
                    mapAim,
                    mazeMarkSymbol,
                    setMap: setMapState,
                    setParticipants,
                    setAim,
                    pushLog,
                },
                p
            ),
        [
            mode,
            marks,
            costs,
            activeId,
            active,
            participants,
            pushLog,
            map,
            mapAim,
            mazeMarkSymbol,
        ]
    );

    const nextTurn = useCallback(() => {
        const alive = participants.filter(
            (p) => p.combatStats.status === CombatStatus.ACTIVE
        );

        if (alive.length === 0) return;

        const index = alive.findIndex((p) => p.basicInfo.id === activeId);

        const next = alive[(index + 1) % alive.length];

        setActiveId(next.basicInfo.id);
        setParticipants((prev) =>
            prev.map((p) =>
                p.basicInfo.id === next.basicInfo.id
                    ? { ...p, battleData: { ...p.battleData, movementUsed: 0 } }
                    : p
            )
        );
        pushLog({ key: 'turn', params: { name: next.basicInfo.name } });
    }, [participants, activeId, pushLog]);

    const reset = useCallback(() => {
        setMapState(authored.map);
        setParticipants(authored.participants);
        setActiveId(authored.participants[0].basicInfo.id);
        setMode('move');
        setMazeMarkSymbol(MAZE_MARK_SYMBOLS[0]);
        setAim(null);
        setHover(null);
        setLog([]);
    }, [authored]);

    const actions: Omit<Required<BattleMapActions>, 'onStroke' | 'onReturn'> = {
        onCellClick,
        onCellHover: setHover,
        onTokenClick: setActiveId,
    };

    return {
        map,
        setMap,
        margin,
        setMargin,
        participants,
        activeId,
        active,
        mode,
        mazeMarkSymbol,
        view,
        actions,
        log,
        controls: { nextTurn, setMode, setMazeMarkSymbol, reset },
    };
}
