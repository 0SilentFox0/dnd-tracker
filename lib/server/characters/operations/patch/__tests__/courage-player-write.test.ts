import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { editableData } from '@/lib/server/characters/operations/patch/editable';
import { parseRules } from '@/lib/utils/rules/schema';

const rules = parseRules({ system: { key: 'homm' } });

const character = {
    campaignId: 'c1',
    controlledBy: 'u1',
    type: 'player',
};

const write = async (isDM: boolean) => {
    const gate = {
        access: { userId: 'u1', campaign: { rules }, isDM },
        character,
    };

    const out = await editableData(
        gate as never,
        {
            morale: 3,
        } as never
    );

    if (!('data' in out)) throw new Error('refused');

    return out.data!;
};

describe('the start of courage in the place the module kept it', () => {
    it('is not written by a player', async () => {
        const data = await write(false);

        expect(data.morale).toBeUndefined();
    });

    it('is written by the DM', async () => {
        expect((await write(true)).morale).toBe(3);
    });
});
