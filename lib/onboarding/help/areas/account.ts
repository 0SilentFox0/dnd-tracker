import type { HelpArticleDef } from '@/lib/onboarding/types';

export const ACCOUNT_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dice-style',
        area: 'account',
        audience: 'all',
        pages: ['/settings/dice'],
        open: { href: '/settings/dice' },
        related: ['player-battle', 'player-character-sheet'],
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'dice-preview' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'dice-colors' },
                    { kind: 'shot', id: 'dice-save' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'link', href: '/settings/dice' },
                ],
            },
        ],
    },
];
