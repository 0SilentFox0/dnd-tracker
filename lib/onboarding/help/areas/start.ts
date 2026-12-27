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
            { blocks: [{ kind: 'list', count: 6 }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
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
            { blocks: [{ kind: 'p' }, { kind: 'link', href: '/campaigns' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 6 },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
];
