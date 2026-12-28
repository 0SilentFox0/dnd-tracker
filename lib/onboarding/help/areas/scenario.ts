import type { HelpArticleDef } from '@/lib/onboarding/types';

export const SCENARIO_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-scenario-show', icon: 'scenario',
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
            {
                icon: 'scenario', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-page' },
                    { kind: 'list', count: 6 },
                ],
            },
            {
                icon: 'graph', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-bindings' },
                ],
            },
            {
                icon: 'show', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'scenario-play-battles' },
                ],
            },
            {
                icon: 'keyboard', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-hotkeys' },
                    { kind: 'list', count: 7 },
                ],
            },
            {
                icon: 'tools', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 5 },
                    { kind: 'shot', id: 'scenario-sections' },
                ],
            },
            {
                icon: 'keyboard', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-toolbar' },
                    { kind: 'list', count: 4 },
                ],
            },
            {
                icon: 'graph', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-graph' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-more' },
                    { kind: 'list', count: 3 },
                ],
            },
        ],
    },
];
