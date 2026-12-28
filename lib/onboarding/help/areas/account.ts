import type { HelpArticleDef } from '@/lib/onboarding/types';

export const ACCOUNT_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dice-style', icon: 'settings',
        area: 'account',
        audience: 'all',
        pages: ['/settings/dice'],
        open: { href: '/settings/dice' },
        related: ['player-battle', 'player-character-sheet'],
        sections: [
            { icon: 'dice', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'dice-preview' }] },
            {
                icon: 'settings', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'dice-colors' },
                    { kind: 'shot', id: 'dice-save' },
                ],
            },
            {
                icon: 'help', blocks: [
                    { kind: 'p' },
                    { kind: 'link', href: '/settings/dice' },
                ],
            },
        ],
    },
];
