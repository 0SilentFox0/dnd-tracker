import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';

describe('effectExpired trigger', () => {
    const a = makeParticipant({ id: 'a' });

    const b = makeParticipant({ id: 'b' });

    const expired = {
        type: 'effectExpired' as const,
        actorId: 'a',
        effectId: 'x',
    };

    it('matches the holder only', () => {
        expect(
            triggerMatches({ event: 'effectExpired' }, expired, a, [a, b])
        ).toBe(true);
        expect(
            triggerMatches({ event: 'effectExpired' }, expired, b, [a, b])
        ).toBe(false);
    });

    it('ignores ordinary events', () => {
        expect(
            triggerMatches(
                { event: 'effectExpired' },
                { type: 'turnEnd', actorId: 'a' },
                a,
                [a, b]
            )
        ).toBe(false);
    });
});
