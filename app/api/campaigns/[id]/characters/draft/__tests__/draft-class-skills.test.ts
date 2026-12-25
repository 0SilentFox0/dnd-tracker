import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateDraft } from '../../[characterId]/draft/update-draft';
import { createDraft } from '../create-draft';

import '@/lib/server/systems/registry';
import {
    insertPlayerDraft,
    loadOwnedDraftCharacter,
    updatePendingDraft,
} from '@/lib/server/characters/draft-store';
import * as apiAuth from '@/lib/utils/api/api-auth';
import { parseRules } from '@/lib/utils/rules/schema';

const wizard = vi.hoisted(() => ({
    id: 'wizard',
    name: 'Wizard',
    icon: null,
    color: null,
    hitDie: 6,
    savingThrows: [],
    proficiencies: { armor: [], weapons: [], tools: [] },
    skillChoices: {
        count: 2,
        from: ['arcana', 'history', 'insight', 'religion'],
    },
    caster: 'full',
    spellcastingAbility: 'intelligence',
    columns: [],
    features: [],
    subclassLevel: 3,
    subclasses: [],
}));

vi.mock('@/lib/db', () => ({
    prisma: { race: { findFirst: vi.fn(async () => ({})) } },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));
vi.mock('@/lib/supabase/avatar-storage', () => ({
    resolveAvatarForPersistence: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/lib/cache/reference-data', () => ({
    getCachedClasses: vi.fn(async () => [wizard]),
}));
vi.mock('@/systems/d20/server/hero/apply-classes', () => ({
    applyClasses: vi.fn(async () => ({
        ok: true,
        data: {
            classes: [{ classId: 'wizard', level: 1 }],
            level: 1,
            class: 'Wizard',
            subclass: null,
            spellSlots: {},
            spellcastingAbility: 'intelligence',
        },
    })),
}));
vi.mock('@/systems/d20/server/hero/choice-refs', () => ({
    loadChoiceRefs: vi.fn(async () => ({
        race: null,
        classesById: { wizard },
        featsById: {},
        spellsById: {},
        backgroundsById: {},
    })),
}));
vi.mock('@/lib/server/characters/draft-store', () => ({
    countPlayerCharacters: vi.fn(async () => 0),
    insertPlayerDraft: vi.fn(async ({ data }) => ({ created: data })),
    loadOwnedDraftCharacter: vi.fn(),
    updatePendingDraft: vi.fn(async (_id, build) => ({
        updated: build({ characteristics: {} }),
    })),
}));

const body = (classSkills?: string[]) =>
    new Request('http://x', {
        method: 'POST',
        body: JSON.stringify({
            name: 'Elora',
            race: 'Human',
            method: 'standard',
            strength: 8,
            dexterity: 14,
            constitution: 13,
            intelligence: 15,
            wisdom: 12,
            charisma: 10,
            classId: 'wizard',
            classSkills,
        }),
    });

const created = () => vi.mocked(insertPlayerDraft).mock.calls[0]?.[0].data;

describe('class skills of a player draft', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u1',
            campaign: {
                id: 'camp',
                maxLevel: 20,
                rules: parseRules({
                    system: { key: 'dnd5e' },
                    classes: { enabled: true },
                }),
                members: [{ userId: 'u1', role: 'player' }],
            },
        } as never);
    });

    it('saves the two skills a wizard picked', async () => {
        const res = await createDraft(body(['arcana', 'history']), 'camp');

        expect(res.status).toBe(200);
        expect(created()?.skills).toEqual({ arcana: 1, history: 1 });
    });

    it.each([
        ['none sent', undefined],
        ['one of two', ['arcana']],
        ['one off the class list', ['arcana', 'athletics']],
        ['more than the class gives', ['arcana', 'history', 'insight']],
    ])('refuses a wizard with %s', async (_, sent) => {
        const res = await createDraft(body(sent), 'camp');

        expect(res.status).toBe(422);
        expect((await res.json()).issues[0].path).toBe('skills');
        expect(insertPlayerDraft).not.toHaveBeenCalled();
    });

    it('swaps the picks of an edited draft and keeps the skill the DM added', async () => {
        vi.mocked(loadOwnedDraftCharacter).mockResolvedValue({
            controlledBy: 'u1',
            status: 'pending',
            race: 'Human',
            goals: [],
            skills: { athletics: 1, arcana: 1, history: 1 },
            raceChoices: {},
            feats: [],
            classes: [{ classId: 'wizard', level: 1 }],
        } as never);

        const res = await updateDraft(
            body(['history', 'insight']),
            'camp',
            'h1'
        );

        expect(res.status).toBe(200);
        expect(updatePendingDraft).toHaveBeenCalled();
        expect((await res.json()).skills).toEqual({
            athletics: 1,
            history: 1,
            insight: 1,
        });
    });
});
