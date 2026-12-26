import { withClippedZones } from '@/lib/utils/battle/placement/clip-zones';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleMapConfig } from '@/types/battle/grid';

type ZonesInput = BattleMapConfig['startZones'] | null | undefined;

/** The battle header with `zones` set (null removes them, undefined keeps what it has), clipped to its own grid. */
export function headerWithZones(header: unknown, zones: ZonesInput) {
    const { startZones: own, ...rest } = header as BattleMapConfig;

    const next = zones === undefined ? own : zones;

    return toInputJson(
        withClippedZones(next ? { ...rest, startZones: next } : rest)
    );
}
