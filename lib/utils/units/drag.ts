import { isTypeGroup, raceIdOfGroup } from '@/lib/utils/units/group-units';
import type { Unit } from '@/types/content/units';

export const UNIT_DRAG_TYPE = 'application/x-unit-id';

export interface UnitDragPayload {
    unitId: string;
    raceId: string | null;
    level: number;
}

export type UnitDropTarget = { raceId: string | null } | { level: number };

export function unitDragPayload(
    unit: Pick<Unit, 'id' | 'raceId' | 'level'>
): string {
    return JSON.stringify({
        unitId: unit.id,
        raceId: unit.raceId ?? null,
        level: unit.level,
    });
}

export function parseUnitDragPayload(raw: string): UnitDragPayload | null {
    try {
        const p = JSON.parse(raw) as Partial<UnitDragPayload> | null;

        if (typeof p?.unitId !== 'string' || !p.unitId) return null;

        return {
            unitId: p.unitId,
            raceId: typeof p.raceId === 'string' ? p.raceId : null,
            level: typeof p.level === 'number' ? p.level : 1,
        };
    } catch {
        return null;
    }
}

export function planUnitDrop(
    payload: UnitDragPayload,
    target: UnitDropTarget
): Partial<Unit> | null {
    if ('level' in target)
        return payload.level === target.level ? null : { level: target.level };

    return payload.raceId === target.raceId ? null : { raceId: target.raceId };
}

export function readUnitDrop(
    raw: string,
    target: UnitDropTarget
): { unitId: string; data: Partial<Unit> } | null {
    const payload = parseUnitDragPayload(raw);

    const data = payload && planUnitDrop(payload, target);

    return payload && data ? { unitId: payload.unitId, data } : null;
}

export function readGroupDrop(
    raw: string,
    groupKey: string
): { unitId: string; data: Partial<Unit> } | null {
    if (isTypeGroup(groupKey)) return null;

    return readUnitDrop(raw, { raceId: raceIdOfGroup(groupKey) });
}

export const carriesUnit = (e: { dataTransfer: DataTransfer }): boolean =>
    e.dataTransfer.types.includes(UNIT_DRAG_TYPE);
