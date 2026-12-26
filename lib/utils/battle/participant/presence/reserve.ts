import { withoutCheckState } from '@/lib/utils/battle/turn/check-pause';
import { fromJson } from '@/lib/utils/common/records/json';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export const isReserved = (p: BattleParticipant): boolean =>
    p.battleData.reserved === true;

export function isReservedSlot(
    entry: { quantity?: number; reserved?: number },
    instanceIndex: number
): boolean {
    const quantity = entry.quantity ?? 1;

    return instanceIndex >= quantity - Math.min(entry.reserved ?? 0, quantity);
}

export const reserveOf = (pending: BattleParticipant[]): BattleParticipant[] =>
    pending.filter(isReserved);

export const summonsOf = (pending: BattleParticipant[]): BattleParticipant[] =>
    pending.filter((p) => !isReserved(p));

export const toReserve = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, reserved: true },
});

/** Off the map and out of the order: the position and per-field state go; «reveal» places the unit again. */
export function returnedToReserve(p: BattleParticipant): BattleParticipant {
    const {
        position: _position,
        dormant: _dormant,
        mazeWakeRound: _wake,
        facing: _facing,
        revealPending: _pending,
        ...battleData
    } = p.battleData;

    return toReserve(withoutCheckState({ ...p, battleData }));
}

export function dropBattleFlag(
    p: BattleParticipant,
    key: 'reserved' | 'revealPending'
): BattleParticipant {
    const battleData = { ...p.battleData };

    delete battleData[key];

    return { ...p, battleData };
}

export const reserveStub = (p: BattleParticipant): BattleParticipant =>
    fromJson<BattleParticipant>({
        basicInfo: { id: p.basicInfo.id, side: p.basicInfo.side },
        battleData: { reserved: true },
    });

export const stubReserve = (
    pending: BattleParticipant[]
): BattleParticipant[] =>
    pending.some(isReserved)
        ? pending.map((p) => (isReserved(p) ? reserveStub(p) : p))
        : pending;

/** The zones only serve the placement at the start of the battle; kept aside for a reset */
export function withoutStartZones<
    T extends Pick<Partial<BattleMapConfig>, 'startZones'> | null | undefined,
>(map: T) {
    if (!map || !map.startZones) return map;

    const { startZones, ...rest } = map;

    return { ...rest, drawnStartZones: startZones };
}

export function withDrawnStartZones(map: BattleMapConfig): BattleMapConfig {
    if (!map.drawnStartZones) return map;

    const { drawnStartZones, ...rest } = map;

    return { ...rest, startZones: drawnStartZones };
}
