import { describe, expect, it, vi } from 'vitest';

import { WFRP_MODULE_SERVER } from '../../server';

import '@/lib/server/systems/registry';
import { getBattleOperation } from '@/lib/server/battles/operations';
import { withoutVersion } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

describe('WFRP_MODULE_SERVER.battle', () => {
    it('channel loads its schema and mutation', async () => {
        const op = await WFRP_MODULE_SERVER.battle?.channel.load({
            attack: vi.fn(),
            spell: vi.fn(),
            legendary: vi.fn(),
        });

        expect(
            op?.schema.safeParse({ participantId: 'hero', roll: 20 }).success
        ).toBe(true);
        expect(typeof op?.mutate).toBe('function');
    });

    it('the channel route resolves by the battle composition and rejects d20', async () => {
        const def = await getBattleOperation('channel', {
            id: 'c',
            battleId: 'b',
        });

        await expect(
            def.mutate(
                { meta: { rules: DEFAULT_RULES } } as never,
                { participantId: 'hero' } as never
            )
        ).rejects.toThrow('wfrpErrors.battleChannelUnsupported');
    });
});

describe('WFRP_MODULE_SERVER.battle version envelope', () => {
    it('every action schema accepts a body carrying expectedVersion', async () => {
        const ops = Object.entries(WFRP_MODULE_SERVER.battle ?? {});

        expect(ops.length).toBeGreaterThan(10);

        for (const [name, op] of ops) {
            const { schema } = await op.load({
                attack: vi.fn(),
                spell: vi.fn(),
                legendary: vi.fn(),
            });

            const res = schema.safeParse(
                withoutVersion({ expectedVersion: 3 })
            );

            const unknownKeys = res.success
                ? []
                : res.error.issues.filter(
                      (i) => i.code === 'unrecognized_keys'
                  );

            expect(unknownKeys, name).toEqual([]);
        }
    });
});
