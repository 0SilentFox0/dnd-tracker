import { describe, expect, it } from 'vitest';

import { createBattleSchema } from '@/lib/schemas/battle/battles';
import { battleMapSchema } from '@/lib/schemas/maps/battle-map-config';

const map = { cols: 10, rows: 10, background: null, opacity: 0.3 };

const unit = (extra: Record<string, unknown>) => ({
    name: 'B',
    participants: [
        { id: 'u1', type: 'unit', side: 'ally', quantity: 2, ...extra },
    ],
});

describe('createBattleSchema participants.starts', () => {
    it('keeps starts with nulls', () => {
        const r = createBattleSchema.safeParse(
            unit({ starts: [{ x: 0, y: 1 }, null] })
        );

        expect(r.success).toBe(true);

        if (r.success) {
            expect(r.data.participants[0].starts).toEqual([
                { x: 0, y: 1 },
                null,
            ]);
        }
    });

    it('rejects starts longer than quantity', () => {
        const r = createBattleSchema.safeParse(
            unit({ starts: [null, null, null] })
        );

        expect(r.success).toBe(false);

        if (!r.success) {
            expect(r.error.issues[0].message).toBe(
                'battleSetup.validation.startsTooMany'
            );
        }
    });

    it('defaults quantity to 1', () => {
        const r = createBattleSchema.safeParse({
            name: 'B',
            participants: [
                { id: 'u', type: 'unit', side: 'ally', starts: [null, null] },
            ],
        });

        expect(r.success).toBe(false);
    });

    it('rejects negative and non-integer coordinates', () => {
        expect(
            createBattleSchema.safeParse(unit({ starts: [{ x: -1, y: 0 }] }))
                .success
        ).toBe(false);
        expect(
            createBattleSchema.safeParse(unit({ starts: [{ x: 0.5, y: 0 }] }))
                .success
        ).toBe(false);
    });
});

describe('battleMapSchema.startZones', () => {
    const zones = {
        ally: [{ x: 0, y: 0, w: 2, h: 3 }],
        enemy: [{ x: 5, y: 5, w: 1, h: 1 }],
    };

    it('keeps startZones in parsed output', () => {
        const r = battleMapSchema.safeParse({ ...map, startZones: zones });

        expect(r.success).toBe(true);

        if (r.success) expect(r.data.startZones).toEqual(zones);
    });

    it('rejects w/h < 1', () => {
        expect(
            battleMapSchema.safeParse({
                ...map,
                startZones: {
                    ally: [{ x: 0, y: 0, w: 0, h: 1 }],
                    enemy: [],
                },
            }).success
        ).toBe(false);
    });

    it('rejects more than 8 rects per side', () => {
        const many = Array.from({ length: 9 }, () => ({
            x: 0,
            y: 0,
            w: 1,
            h: 1,
        }));

        expect(
            battleMapSchema.safeParse({
                ...map,
                startZones: { ally: many, enemy: [] },
            }).success
        ).toBe(false);
    });

    it.each([
        ['h of 0', { x: 0, y: 0, w: 1, h: 0 }],
        ['negative x', { x: -1, y: 0, w: 1, h: 1 }],
        ['negative w', { x: 0, y: 0, w: -2, h: 1 }],
        ['oversized w', { x: 0, y: 0, w: 201, h: 1 }],
        ['oversized y', { x: 0, y: 201, w: 1, h: 1 }],
    ])('rejects a rect with %s', (_, rect) => {
        expect(
            battleMapSchema.safeParse({
                ...map,
                startZones: { ally: [], enemy: [rect] },
            }).success
        ).toBe(false);
    });

    it('rejects more than 8 enemy rects', () => {
        const many = Array.from({ length: 9 }, () => ({
            x: 0,
            y: 0,
            w: 1,
            h: 1,
        }));

        expect(
            battleMapSchema.safeParse({
                ...map,
                startZones: { ally: [], enemy: many },
            }).success
        ).toBe(false);
    });
});
