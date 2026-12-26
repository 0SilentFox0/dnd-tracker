import { describe, expect, it } from 'vitest';

import {
    createCampaignSchema,
    joinCampaignSchema,
    updateCampaignSchema,
} from '@/lib/schemas/campaign/campaigns';

describe('create with a system', () => {
    it('accepts a key with modules', () => {
        expect(
            createCampaignSchema.safeParse({
                name: 'A',
                system: { key: 'dnd5e', modules: ['morale'] },
            }).success
        ).toBe(true);
    });

    it('rejects a system together with a template', () => {
        const result = createCampaignSchema.safeParse({
            name: 'A',
            templateId: 't1',
            system: { key: 'dnd5e' },
        });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]).toMatchObject({
            path: ['system'],
            message: 'validation.systemWithTemplate',
        });
    });

    it('rejects malformed module ids', () => {
        expect(
            createCampaignSchema.safeParse({
                name: 'A',
                system: { key: 'dnd5e', modules: ['Bad'] },
            }).success
        ).toBe(false);
    });
});

describe('critChoiceByDm', () => {
    it('update-схема приймає boolean і відкидає інше', () => {
        expect(
            updateCampaignSchema.parse({ critChoiceByDm: true }).critChoiceByDm
        ).toBe(true);
        expect(
            updateCampaignSchema.safeParse({ critChoiceByDm: 'yes' }).success
        ).toBe(false);
        expect(updateCampaignSchema.parse({}).critChoiceByDm).toBeUndefined();
    });

    it('create-схема за замовчуванням false', () => {
        expect(
            createCampaignSchema.parse({
                name: 'Зоря',
                system: { key: 'dnd5e' },
            }).critChoiceByDm
        ).toBe(false);
    });

    it('create-схема вимагає шаблон або систему', () => {
        const result = createCampaignSchema.safeParse({ name: 'Зоря' });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]).toMatchObject({
            path: ['system'],
            message: 'validation.systemRequired',
        });
        expect(
            createCampaignSchema.safeParse({ name: 'Зоря', templateId: 't1' })
                .success
        ).toBe(true);
    });
});

describe('campaign cover image', () => {
    it('accepts a URL, uploaded image data, and clearing the cover', () => {
        expect(
            updateCampaignSchema.parse({
                coverImage: 'https://example.com/cover.webp',
            }).coverImage
        ).toBe('https://example.com/cover.webp');
        expect(
            updateCampaignSchema.parse({
                coverImage: 'data:image/webp;base64,AAAA',
            }).coverImage
        ).toBe('data:image/webp;base64,AAAA');
        expect(updateCampaignSchema.parse({ coverImage: null }).coverImage).toBe(
            null
        );
    });

    it('limits uploaded cover data size', () => {
        expect(
            updateCampaignSchema.safeParse({ coverImage: 'x'.repeat(5_500_001) })
                .success
        ).toBe(false);
    });
});

describe('joinCampaignSchema', () => {
    it('trims and uppercases the code', () => {
        expect(joinCampaignSchema.parse({ inviteCode: ' ab3k9z ' })).toEqual({
            inviteCode: 'AB3K9Z',
        });
    });

    it('rejects an empty code', () => {
        expect(joinCampaignSchema.safeParse({ inviteCode: '  ' }).success).toBe(
            false
        );
    });
});
