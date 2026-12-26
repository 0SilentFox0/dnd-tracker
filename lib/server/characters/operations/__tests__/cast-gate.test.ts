import { NextResponse } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { castOperation } from '../cast';

import { CharacterStatus } from '@/lib/constants/characters';

const gate = vi.fn();

vi.mock('@/lib/server/characters/access', () => ({
    requireCharacterAccess: () => gate(),
}));

const run = (isDM: boolean) => {
    gate.mockReturnValue({
        access: { isDM },
        character: { status: CharacterStatus.PENDING },
    });

    return castOperation.gate({ campaignId: 'c', characterId: 'h' } as never);
};

describe('utility cast of a draft hero', () => {
    it('is refused to the player, the DM is not stopped', async () => {
        const refused = await run(false);

        expect(refused).toBeInstanceOf(NextResponse);
        expect((refused as NextResponse).status).toBe(403);
        expect(await run(true)).not.toBeInstanceOf(NextResponse);
    });
});
