import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ChoicesBodySchema } from '@/systems/d20/rules/choices/schema';
import { saveCharacterChoices } from '@/systems/d20/server/operations/handlers/choices-handler';

const h = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn() }));

vi.mock('@/lib/server/systems/kit', async (original) => ({
    ...(await original<object>()),
    assertNotInActiveBattle: vi.fn(),
    lockCharacters: vi.fn(),
    prisma: {
        $transaction: (run: (tx: unknown) => unknown) =>
            run({ character: { findUnique: h.findUnique, update: h.update } }),
    },
}));

const stored = {
    id: 'h',
    campaignId: 'c',
    race: 'elf',
    feats: [],
    raceChoices: { lineage: [{ id: 'theirs' }] },
    classes: [],
    inventory: null,
    user: null,
};

const rules = DEFAULT_RULES;

const gate = {
    access: { isDM: true, campaign: { rules } },
    character: { id: 'h', campaignId: 'c' },
} as never;

const seenEmpty = { raceChoices: fieldFingerprint({}) };

describe('choices saved over a base', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.findUnique.mockResolvedValue(stored);
    });

    it('the schema keeps the base', () => {
        expect(
            ChoicesBodySchema.parse({ raceChoices: {}, _base: seenEmpty })._base
        ).toEqual(seenEmpty);
    });

    it('refuses picks over a value changed since they were opened', async () => {
        await expect(
            saveCharacterChoices(gate, {
                raceChoices: { lineage: [{ id: 'mine' }] },
                _base: seenEmpty,
            })
        ).rejects.toMatchObject({ status: 409 });
        expect(h.update).not.toHaveBeenCalled();
    });

    it('a body with nothing but a base answers the stored hero and writes nothing', async () => {
        const answered = await saveCharacterChoices(gate, {
            _base: {},
        });

        expect(answered).toMatchObject({ raceChoices: stored.raceChoices });
        expect(h.update).not.toHaveBeenCalled();
    });
});
