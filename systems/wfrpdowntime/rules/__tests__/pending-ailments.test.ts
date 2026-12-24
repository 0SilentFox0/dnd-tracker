import { describe, expect, it } from 'vitest';

import { settlePendingAilments } from '../pending-ailments';
import { type Ailment } from '../types';

import { AILMENTS_MAX } from '@/systems/wfrp/rules/spell-state';

const a = (id: string, kind: Ailment['kind']): Ailment => ({
    id,
    kind,
    daysLeft: 3,
    label: id,
});

describe('settlePendingAilments', () => {
    it('inflicts a festering wound', () => {
        const r = settlePendingAilments(
            [],
            [{ kind: 'festering', op: 'inflict' }],
            () => 'n'
        );

        expect(r).toEqual([
            expect.objectContaining({ id: 'n', kind: 'festering' }),
        ]);
    });

    it('cures the oldest disease only', () => {
        const r = settlePendingAilments(
            [a('f', 'festering'), a('d1', 'disease'), a('d2', 'disease')],
            [{ kind: 'disease', op: 'cure' }],
            () => 'n'
        );

        expect(r.map((x) => x.id)).toEqual(['f', 'd2']);
    });

    it('respects the cap and ignores a cure with nothing to cure', () => {
        const full = Array.from({ length: AILMENTS_MAX }, (_, i) =>
            a(`x${i}`, 'disease')
        );

        expect(
            settlePendingAilments(
                full,
                [{ kind: 'festering', op: 'inflict' }],
                () => 'n'
            )
        ).toHaveLength(AILMENTS_MAX);

        expect(
            settlePendingAilments(
                [],
                [{ kind: 'disease', op: 'cure' }],
                () => 'n'
            )
        ).toEqual([]);
    });
});

describe('settlePendingAilments cure counts', () => {
    it('three cure entries remove the three oldest diseases', () => {
        const list = [a('d1', 'disease'), a('f', 'festering'), a('d2', 'disease'), a('d3', 'disease'), a('d4', 'disease')];

        const r = settlePendingAilments(
            list,
            Array.from({ length: 3 }, () => ({ kind: 'disease' as const, op: 'cure' as const })),
            () => 'n'
        );

        expect(r.map((x) => x.id)).toEqual(['f', 'd4']);
    });
});
