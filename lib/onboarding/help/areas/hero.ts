import type { HelpArticleDef } from '@/lib/onboarding/types';

export const HERO_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'player-character-sheet',
        area: 'hero',
        audience: 'all',
        pages: [
            '/campaigns/[id]/character',
            '/campaigns/[id]/character/edit',
            '/campaigns/[id]/dm/characters/[characterId]',
        ],
        open: { rail: 'my-character' },
        related: ['player-quickstart', 'player-battle', 'dice-style'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'sheet-overview' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 6 },
                    { kind: 'shot', id: 'sheet-tabs' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'sheet-story' }] },
        ],
    },
];
