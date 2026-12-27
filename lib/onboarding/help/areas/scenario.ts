import type { HelpArticleDef } from '@/lib/onboarding/types';

export const SCENARIO_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-scenario-show',
        area: 'scenario',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/scenario',
            '/campaigns/[id]/dm/scenario/[pageId]',
            '/campaigns/[id]/dm/graph',
            '/campaigns/[id]/dm/show',
            '/campaigns/[id]/dm/show/[deckId]',
            '/campaigns/[id]/show',
        ],
        open: { rail: 'scenario' },
        related: ['dm-soundboard', 'dm-acquaintances', 'dm-game-session'],
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 6 }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 7 }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 5 }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
        ],
    },
];
