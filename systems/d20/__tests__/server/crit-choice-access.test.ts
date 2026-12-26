import { describe, expect, it } from 'vitest';

import { createCritChoiceMutation } from '@/systems/d20/server/battle/crit-choice-mutation';

describe('crit choice with nothing offered to the player', () => {
    it('cannot be resumed by a player', async () => {
        const run = createCritChoiceMutation({} as never);

        const ctx = {
            isDM: false,
            userId: 'stranger',
            participants: [],
            pending: [],
            scene: {
                round: 1,
                pendingChoice: {
                    shown: { action: 'attack', actorId: 'a', triggers: [] },
                    hidden: { seed: 1, request: {}, userId: 'u', isDM: false },
                },
            },
        };

        await expect(
            run(ctx as never, { choices: {} } as never)
        ).rejects.toMatchObject({ status: 403 });
    });
});
