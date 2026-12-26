import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { loadFocus } from '@/lib/ai/context/focus';
import { parseRules } from '@/lib/utils/rules/schema';

const db = vi.hoisted(() => ({
    character: { findFirst: vi.fn(), findMany: vi.fn() },
    campaign: { findUnique: vi.fn() },
}));

vi.mock('@/lib/db', () => ({ prisma: db }));

const focus = { kind: 'character' as const, characterId: 'h1' };

const load = async (key: string) => {
    const out = await loadFocus('c1', focus, parseRules({ system: { key } }));

    return out.kind === 'character' ? out.character : null;
};

describe('the hero in focus', () => {
    beforeEach(() => vi.clearAllMocks());

    it('carries the figures of the system, not an armour class of the core', async () => {
        db.character.findFirst.mockResolvedValue({
            id: 'h1',
            name: 'Ulf',
            level: 1,
            race: 'human',
            characteristics: {},
        });

        const hero = await load('wfrp');

        expect(
            db.character.findFirst.mock.calls[0][0].select
        ).not.toHaveProperty('armorClass');
        expect(hero).toHaveProperty('woundsMax');
        expect(hero).not.toHaveProperty('armorClass');
        expect(hero).not.toHaveProperty('class');
    });

    it('keeps the core figures for a system without its own', async () => {
        db.character.findFirst.mockResolvedValue({
            id: 'h1',
            name: 'Ann',
            level: 3,
            class: 'wizard',
            race: 'elf',
            armorClass: 14,
            characteristics: {},
        });

        expect(await load('dnd5e')).toMatchObject({
            level: 3,
            class: 'wizard',
            armorClass: 14,
        });
    });
});
