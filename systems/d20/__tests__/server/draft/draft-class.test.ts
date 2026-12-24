import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import {
    loadClassMode,
    resolveDraftClass,
} from '@/systems/d20/server/draft/draft-class';
import { draftFields } from '@/systems/d20/server/draft/draft-data';
import {
    classDraftSchema,
    draftSchema,
} from '@/systems/d20/server/draft/draft-schema';

const mocks = vi.hoisted(() => ({
    getCachedClasses: vi.fn(),
    applyClasses: vi.fn(),
}));

vi.mock('@/lib/cache/reference-data', () => ({
    getCachedClasses: mocks.getCachedClasses,
}));
vi.mock('@/systems/d20/server/hero/apply-classes', () => ({
    applyClasses: mocks.applyClasses,
}));

const on = {
    ...DEFAULT_RULES,
    classes: { ...DEFAULT_RULES.classes, enabled: true },
};

const base = {
    name: 'Герой',
    race: 'Люди',
    method: 'standard',
    strength: 15,
    dexterity: 14,
    constitution: 13,
    intelligence: 12,
    wisdom: 10,
    charisma: 8,
};

beforeEach(() => vi.clearAllMocks());

describe('loadClassMode', () => {
    it('needs enabled rules and at least one class', async () => {
        mocks.getCachedClasses.mockResolvedValue([{ id: 'c1' }]);

        expect(await loadClassMode('camp', on)).toHaveProperty('c1');
        expect(await loadClassMode('camp', DEFAULT_RULES)).toBeNull();

        mocks.getCachedClasses.mockResolvedValue([]);

        expect(await loadClassMode('camp', on)).toBeNull();
    });
});

describe('resolveDraftClass', () => {
    it('requires classId', async () => {
        expect(
            await resolveDraftClass({
                campaignId: 'c',
                rules: on,
                maxLevel: 20,
                classId: undefined,
            })
        ).toEqual({
            ok: false,
            status: 422,
            error: API_ERRORS.DRAFT_CLASS_REQUIRED,
        });
    });

    it('applies a level-1 class entry and clears the archetype', async () => {
        mocks.applyClasses.mockResolvedValue({
            ok: true,
            data: {
                classes: [{ classId: 'c1', level: 1 }],
                level: 1,
                class: 'Бард',
                subclass: null,
                spellSlots: { '1': { max: 2, current: 2 } },
                spellcastingAbility: 'charisma',
            },
        });

        const res = await resolveDraftClass({
            campaignId: 'c',
            rules: on,
            maxLevel: 20,
            classId: 'c1',
        });

        expect(mocks.applyClasses).toHaveBeenCalledWith(
            expect.objectContaining({ entries: [{ classId: 'c1', level: 1 }] })
        );
        expect(res).toMatchObject({
            ok: true,
            fields: {
                class: 'Бард',
                level: 1,
                archetype: null,
                classes: [{ classId: 'c1', level: 1 }],
            },
            spellSlots: { '1': { max: 2, current: 2 } },
        });
    });

    it('passes applyClasses errors through', async () => {
        mocks.applyClasses.mockResolvedValue({
            ok: false,
            status: 422,
            error: API_ERRORS.CLASS_NOT_FOUND,
        });

        expect(
            await resolveDraftClass({
                campaignId: 'c',
                rules: on,
                maxLevel: 20,
                classId: 'x',
            })
        ).toMatchObject({ ok: false, error: API_ERRORS.CLASS_NOT_FOUND });
    });
});

describe('draft schemas', () => {
    it('HOMM schema still requires class and archetype', () => {
        expect(draftSchema.safeParse(base).success).toBe(false);
        expect(
            draftSchema.safeParse({
                ...base,
                class: 'Воїн',
                archetype: 'warrior',
            }).success
        ).toBe(true);
    });

    it('class schema accepts classId without class/archetype', () => {
        const parsed = classDraftSchema.parse({
            ...base,
            classId: 'c1',
            class: 'ignored',
            archetype: 'mage',
        });

        expect(parsed).toMatchObject({ classId: 'c1' });
        expect(parsed).not.toHaveProperty('archetype');
        expect(draftFields(parsed, DEFAULT_RULES)).toMatchObject({
            class: '',
            archetype: null,
        });
    });

    it('draftFields leaves archetype alone without heroscaling', () => {
        const parsed = draftSchema.parse({
            ...base,
            class: 'Wizard',
            archetype: 'mage',
        });

        const bare = parseRules({ system: { key: 'dnd5e' } });

        expect(draftFields(parsed, bare).archetype).toBeUndefined();
        expect(draftFields(parsed, DEFAULT_RULES).archetype).toBe('mage');
    });
});
