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
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'link', href: '/settings/dice' },
                ],
            },
        ],
    },
];
