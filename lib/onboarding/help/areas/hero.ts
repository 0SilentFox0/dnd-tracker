import type { HelpArticleDef } from '@/lib/onboarding/types';

export const HERO_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'player-character-sheet', icon: 'hero',
        area: 'hero',
        audience: 'all',
        pages: [
            '/campaigns/[id]/character',
            '/campaigns/[id]/character/edit',
            '/campaigns/[id]/dm/characters/[characterId]',
        ],
        open: { rail: { dm: 'characters', player: 'my-character' } },
        related: ['player-quickstart', 'player-battle', 'dice-style'],
        sections: [
            {
                icon: 'hero', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'sheet-overview' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'sheet-level-up' },
                ],
            },
            {
                icon: 'skills', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 7 },
                    { kind: 'shot', id: 'sheet-tabs' },
                ],
            },
            { icon: 'journal', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'sheet-story' }] },
            {
                icon: 'spells', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 5 },
                    { kind: 'shot', id: 'spell-book' },
                ],
            },
        ],
    },
];
