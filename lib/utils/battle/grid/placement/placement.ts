import { ParticipantSide } from '@/lib/constants/battle';
import { cellKey, cellsByRing, footprint, gridOf } from '@/lib/utils/battle/grid/geometry';
import { fits, footprintSizeOf, occupiesCells } from '@/lib/utils/battle/grid/occupancy';
import { modePlaceAll } from '@/lib/utils/battle/modes/server';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const MIN_SIDE_GAP = 4;

const MAX_SIDE_GAP = 8;

export function sideGap(cols: number): number {
    const gap = clamp(Math.round(cols / 3), MIN_SIDE_GAP, MAX_SIDE_GAP);

    return clamp(gap, 1, Math.max(1, cols - 1));
}

function sideFronts(cols: number): { ally: number; enemy: number } {
    const gap = sideGap(cols);

    const enemy = Math.min(
        cols - 1,
        Math.max(0, Math.floor((cols - gap) / 2)) + gap
    );

    return { ally: Math.max(0, enemy - gap), enemy };
}

function sideColumns(map: BattleMapConfig, side: string, centred: boolean) {
    const isEnemy = side === ParticipantSide.ENEMY;

    if (!centred) {
        return Array.from({ length: map.cols }, (_, i) =>
            isEnemy ? map.cols - 1 - i : i
        );
    }

    const { ally, enemy } = sideFronts(map.cols);

    const front = isEnemy ? enemy : ally;

    const inward = Array.from({ length: isEnemy ? enemy : ally }, (_, i) =>
        isEnemy ? enemy - 1 - i : ally - 1 - i
    );

    const outward = Array.from({ length: map.cols - 1 - front }, (_, i) =>
        front + 1 + i
    );

    return isEnemy
        ? [front, ...outward, ...inward]
        : [front, ...inward, ...outward];
}

function sideAnchors(
    map: BattleMapConfig,
    side: string,
    centred: boolean
): GridPoint[] {
    const cols = sideColumns(map, side, centred);

    const mid = (map.rows - 1) / 2;

    const byMid = Array.from({ length: map.rows }, (_, i) => i).sort(
        (a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b
    );

    const base = byMid[0] % 2;

    const spread = cols.slice(0, Math.max(1, Math.floor(map.cols / 2)));

    const primary = spread.flatMap((x, i) =>
        byMid.filter((y) => (y + i) % 2 === base).map((y) => ({ x, y }))
    );

    const taken = new Set(primary.map(cellKey));

    const rest = cols
        .flatMap((x) => byMid.map((y) => ({ x, y })))
        .filter((a) => !taken.has(cellKey(a)));

    return [...primary, ...rest];
}

export function placeParticipants(
    map: BattleMapConfig,
    participants: BattleParticipant[]
): BattleParticipant[] {
    const own = modePlaceAll(map, participants);

    if (own) return own;

    const grid = gridOf(map);

    const blocked = new Set<string>();

    const positions = new Map<string, GridPoint>();

    for (const p of participants) {
        const position = p.battleData.position;

        if (
            !position ||
            !occupiesCells(p) ||
            !fits(map, position, footprintSizeOf(p, grid), blocked)
        )
            continue;

        for (const c of footprint(position, footprintSizeOf(p, grid), grid))
            blocked.add(cellKey(c));
        positions.set(p.basicInfo.id, position);
    }

    const centred = !participants.some((p) => p.battleData.position);

    const anchorsBySide = new Map<string, GridPoint[]>();

    const anchorsOf = (side: string): GridPoint[] => {
        let list = anchorsBySide.get(side);

        if (!list) {
            list = sideAnchors(map, side, centred);
            anchorsBySide.set(side, list);
        }

        return list;
    };

    return participants.map((p) => {
        if (!occupiesCells(p) || positions.has(p.basicInfo.id)) return p;

        const size = footprintSizeOf(p, grid);

        const shift = (a: GridPoint) =>
            p.basicInfo.side === ParticipantSide.ENEMY
                ? { x: a.x - size + 1, y: a.y }
                : a;

        const summoner = p.battleData.summonedBy
            ? positions.get(p.battleData.summonedBy)
            : undefined;

        const near = p.battleData.position ?? summoner;

        let anchor: GridPoint | undefined;

        if (near) {
            for (const a of cellsByRing(map, near, grid))
                if (fits(map, a, size, blocked)) {
                    anchor = a;
                    break;
                }
        } else {
            for (const raw of anchorsOf(p.basicInfo.side)) {
                const a = shift(raw);

                if (fits(map, a, size, blocked)) {
                    anchor = a;
                    break;
                }
            }
        }

        if (!anchor) return p;

        for (const c of footprint(anchor, size, grid))
            blocked.add(cellKey(c));
        positions.set(p.basicInfo.id, anchor);

        return { ...p, battleData: { ...p.battleData, position: anchor } };
    });
}
