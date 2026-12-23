import { describe, expect, it } from 'vitest';

import { updateRaceSchema, updateSpellSchema } from '@/lib/schemas';

describe('races icon', () => {
    it('приймає URL і порожнє значення', () => {
        expect(updateRaceSchema.parse({ icon: 'https://x/elf.png' }).icon).toBe(
            'https://x/elf.png'
        );
        expect(updateRaceSchema.parse({ icon: '' }).icon).toBeNull();
    });

    it('відхиляє data: URL (base64 у колонці роздуло б кожну відповідь)', () => {
        expect(() =>
            updateRaceSchema.parse({ icon: 'data:image/png;base64,AAAA' })
        ).toThrow();
    });

    it('повідомлення — ключі каталогу', () => {
        expect(
            updateRaceSchema.safeParse({ icon: 'data:image/png;base64,AAAA' })
                .error?.issues[0].message
        ).toBe('races.validation.iconUrl');
        expect(
            updateRaceSchema.safeParse({ color: 'red' }).error?.issues[0]
                .message
        ).toBe('races.validation.color');
    });
});

describe('spell and race icons are image links', () => {
    const icons = [
        ['race', (icon: unknown) => updateRaceSchema.safeParse({ icon })],
        ['spell', (icon: unknown) => updateSpellSchema.safeParse({ icon })],
        [
            'racial ability',
            (icon: unknown) =>
                updateRaceSchema.safeParse({
                    passiveAbility: { description: '', icon },
                }),
        ],
    ] as const;

    it.each(icons)('%s: accepts a link, a site path and an empty value', (_, parse) => {
        for (const icon of ['https://a.example/x.png', '/icons/x.webp', ''])
            expect(parse(icon).success, icon).toBe(true);
    });

    it.each(icons)('%s: refuses what a browser reads as another host', (_, parse) => {
        for (const icon of [
            '/\t/evil.example/x y.png',
            '/\\evil.example/x.png',
            'data:image/png;base64,AAAA',
            'javascript:alert(1)',
            'elf.png',
        ])
            expect(parse(icon).success, icon).toBe(false);
    });

    it('an empty spell icon clears the column', () => {
        expect(updateSpellSchema.parse({ icon: '' }).icon).toBeNull();
        expect(updateSpellSchema.parse({ icon: null }).icon).toBeNull();
        expect(updateSpellSchema.parse({}).icon).toBeUndefined();
    });
});
