import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    dropBattleFlag,
    isReserved,
    reserveOf,
    summonsOf,
    toReserve,
    withoutStartZones,
} from '@/lib/utils/battle/participant/presence/reserve';

const base = createMockParticipant();

const wolf = createMockParticipant({
    basicInfo: { ...base.basicInfo, id: 'wolf' },
});

const imp = toReserve(
    createMockParticipant({ basicInfo: { ...base.basicInfo, id: 'imp' } })
);

describe('reserve helpers', () => {
    it('розділяє pending на резерв і саммонів', () => {
        expect(isReserved(imp)).toBe(true);
        expect(reserveOf([wolf, imp]).map((p) => p.basicInfo.id)).toEqual([
            'imp',
        ]);
        expect(summonsOf([wolf, imp]).map((p) => p.basicInfo.id)).toEqual([
            'wolf',
        ]);
    });

    it('dropBattleFlag прибирає ключ, а не ставить false', () => {
        const out = dropBattleFlag(imp, 'reserved');

        expect('reserved' in out.battleData).toBe(false);
        expect(isReserved(out)).toBe(false);
    });
});

describe('withoutStartZones: початкові позиції', () => {
    it('withoutStartZones скидає startZones і лишає решту', () => {
        const map = {
            cols: 4,
            rows: 4,
            opacity: 1,
            startZones: { ally: [{ x: 0, y: 0, w: 1, h: 1 }], enemy: [] },
        };

        expect(withoutStartZones(map)).toEqual({
            cols: 4,
            rows: 4,
            opacity: 1,
            drawnStartZones: map.startZones,
        });
        expect(withoutStartZones(null)).toBeNull();

        const plain: { cols: number; rows: number; startZones?: undefined } = {
            cols: 4,
            rows: 4,
        };

        expect(withoutStartZones(plain)).toBe(plain);
    });
});
