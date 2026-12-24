import { describe, expect, it, vi } from 'vitest';

const loadOperation = async (name: string) => {
    await import('@/lib/server/systems/registry');

    const { D20_MODULE_SERVER } = await import('../../server');

    const deps = { attack: vi.fn(), spell: vi.fn() };

    return D20_MODULE_SERVER.battle?.[name].load(deps);
};

const legendaryBody = {
    participantId: 'dragon',
    option: { kind: 'attack', attackIndex: 0, targetId: 'hero' },
};

describe('D20_MODULE_SERVER.battle', () => {
    it('crit-choice loads its schema and mutation', async () => {
        const op = await loadOperation('crit-choice');

        expect(op?.schema.safeParse({ cancel: true }).success).toBe(true);
        expect(typeof op?.mutate).toBe('function');
    });

    it('legendary is an operation of its own', async () => {
        const op = await loadOperation('legendary');

        expect(op?.schema.safeParse(legendaryBody).success).toBe(true);
        expect(
            op?.schema.safeParse({ ...legendaryBody, option: { kind: 'x' } })
                .success
        ).toBe(false);
        expect(typeof op?.mutate).toBe('function');
    });

    it('core-action still takes the legendary body of an open tab', async () => {
        const op = await loadOperation('core-action');

        expect(
            op?.schema.safeParse({ ...legendaryBody, action: 'legendary' })
                .success
        ).toBe(true);
        expect(op?.schema.safeParse(legendaryBody).success).toBe(false);
    });
});
