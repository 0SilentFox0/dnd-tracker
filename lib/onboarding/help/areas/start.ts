import type { HelpArticleDef } from '@/lib/onboarding/types';

export const START_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-quickstart',
        area: 'start',
        audience: 'dm',
        pages: ['/campaigns/[id]'],
        open: { rail: 'overview' },
        related: [
            'dm-world',
            'dm-units-balance',
            'dm-battle',
            'player-quickstart',
        ],
        sections: [
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'list', count: 6 },
                    { kind: 'p' },
                    { kind: 'shot', id: 'campaign-checklist' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'campaign-invite' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'characters-pending' },
                    { kind: 'p' },
                ],
            },
        ],
    },
    {
        slug: 'player-quickstart',
        area: 'start',
        audience: 'player',
        pages: [
            '/campaigns',
            '/join/[code]',
            '/campaigns/[id]/character/new',
            '/campaigns/[id]/character/draft',
        ],
        open: { rail: 'overview' },
        related: [
            'player-character-sheet',
            'player-battle',
            'player-world-map',
        ],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'join-campaign' },
                    { kind: 'link', href: '/campaigns' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'hero-draft-start' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'hero-draft-form' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 7 },
                    { kind: 'shot', id: 'hero-sheet-phone' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'sheet-level-up' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'show-button' }] },
        ],
    },
];
