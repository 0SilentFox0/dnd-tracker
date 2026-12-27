import type { HelpArticleDef } from '@/lib/onboarding/types';

export const PLAYER_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'campaign-call',
        audience: 'all',
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dice-style',
        audience: 'all',
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }] },
            { blocks: [{ kind: 'p' }, { kind: 'link', href: '/settings/dice' }] },
        ],
    },
    {
        slug: 'player-rule-book',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-quickstart',
        audience: 'player',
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
    {
        slug: 'player-battle',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-world-map',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-acquaintances',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-character-sheet',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 6 }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-journal',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
    {
        slug: 'player-reference',
        audience: 'player',
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
