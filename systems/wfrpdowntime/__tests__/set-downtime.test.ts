import { describe, expect, it } from 'vitest';

import { nextDowntimeState } from '@/systems/wfrpdowntime/server/set-downtime';

const ill = { id: 'a1', kind: 'disease' as const, daysLeft: 5, label: 'fever' };

describe('nextDowntimeState', () => {
    it('a stale draft does not bring back an ailment that is gone', () => {
        const next = nextDowntimeState(
            { ailments: [] },
            {
                endeavour: null,
                ailments: [ill, { kind: 'injury', daysLeft: 3, label: 'cut' }],
            },
            [],
            false
        );

        expect(next.ailments.map((a) => a.label)).toEqual(['cut']);
    });
});
