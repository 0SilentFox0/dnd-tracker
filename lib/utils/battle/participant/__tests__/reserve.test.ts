import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    dropBattleFlag,
    isReserved,
    publicMap,
    publicSetup,
    reserveOf,
    summonsOf,
    toReserve,
} from '@/lib/utils/battle/participant/reserve';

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

describe('publicSetup / publicMap: початкові позиції', () => {
    const starts = [{ x: 1, y: 1 }];

    it('publicSetup прибирає starts, також без резерву', () => {
        const setup = [
            { id: 'u1', type: 'unit' as const, side: 'ally' as const, quantity: 1, starts },
        ];

        expect(publicSetup(setup)).toEqual([
            { id: 'u1', type: 'unit', side: 'ally', quantity: 1 },
        ]);
    });

    it('publicSetup прибирає starts і резерв разом', () => {
        const out = publicSetup([
            { id: 'u1', type: 'unit', side: 'ally', quantity: 3, reserved: 1, starts },
        ]);

        expect(out).toEqual([{ id: 'u1', type: 'unit', side: 'ally', quantity: 2 }]);
    });

    it('publicSetup без starts і резерву повертає той самий масив', () => {
        const setup = [{ id: 'u1', type: 'unit' as const, side: 'ally' as const }];

        expect(publicSetup(setup)).toBe(setup);
    });

    it('publicMap скидає startZones і лишає решту', () => {
        const map = {
            cols: 4,
            rows: 4,
            opacity: 1,
            startZones: { ally: [{ x: 0, y: 0, w: 1, h: 1 }], enemy: [] },
        };

        expect(publicMap(map)).toEqual({ cols: 4, rows: 4, opacity: 1 });
        expect(publicMap(null)).toBeNull();

        const plain: { cols: number; rows: number; startZones?: undefined } = {
            cols: 4,
            rows: 4,
        };

        expect(publicMap(plain)).toBe(plain);
    });
});
