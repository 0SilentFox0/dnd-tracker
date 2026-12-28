// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HelpArticleView } from '@/components/onboarding/HelpArticleView';
import type { Translator } from '@/lib/i18n/translate/translator';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const t = Object.assign((key: string) => `T:${key}`, {
    has: () => true,
    raw: () => undefined,
}) as Translator;

describe('HelpArticleView', () => {
    it('рендерить розділи, абзаци, списки й посилання за ключами', () => {
        render(
            <HelpArticleView
                article={{
                    slug: 's',
                    area: 'battle',
                    audience: 'dm',
                    icon: 'battle',
                    sections: [
                        {
                            icon: 'help',
                            blocks: [
                                { kind: 'p' },
                                { kind: 'list', count: 2 },
                                { kind: 'link', href: '/help' },
                            ],
                        },
                    ],
                }}
                t={t}
            />
        );

        expect(
            screen.getByRole('heading', { name: 'T:s.sections.s0.heading' })
        ).toBeTruthy();
        expect(screen.getByText('T:s.sections.s0.b0')).toBeTruthy();
        expect(
            screen.getAllByRole('listitem').map((li) => li.textContent)
        ).toEqual(['T:s.sections.s0.b1.i0', 'T:s.sections.s0.b1.i1']);
        expect(
            screen
                .getByRole('link', { name: 'T:s.sections.s0.b2' })
                .getAttribute('href')
        ).toBe('/help');
    });

    it.each([
        ['MacIntel', '⌘K'],
        ['Win32', 'Ctrl+K'],
    ])('tables a keys block for %s and skips a shot', (platform, label) => {
        vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);

        const { container } = render(
            <HelpArticleView
                article={{
                    slug: 's',
                    area: 'battle',
                    audience: 'dm',
                    icon: 'battle',
                    sections: [
                        {
                            icon: 'help',
                            blocks: [
                                { kind: 'shot', id: 'x' },
                                { kind: 'keys', keys: ['Mod-k'] },
                            ],
                        },
                    ],
                }}
                t={t}
            />
        );

        expect(screen.getByRole('rowheader').textContent).toBe(label);
        expect(screen.getByRole('cell').textContent).toBe(
            'T:s.sections.s0.b1.i0'
        );
        expect(container.textContent).not.toContain('s0.b0');
    });
});
