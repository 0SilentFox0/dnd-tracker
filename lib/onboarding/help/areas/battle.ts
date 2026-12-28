import type { HelpArticleDef } from '@/lib/onboarding/types';

export const BATTLE_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-units-balance',
        area: 'battle',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/units',
            '/campaigns/[id]/dm/units/[unitId]',
            '/campaigns/[id]/dm/battles/new',
        ],
        open: { rail: 'units' },
        related: ['dm-battle', 'dm-battle-plan', 'dm-world'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'unit-lore' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-balance' },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'battle-reserve' }] },
        ],
    },
    {
        slug: 'dm-battle',
        area: 'battle',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/battles',
            '/campaigns/[id]/dm/battles/[battleId]',
            '/campaigns/[id]/battles/[battleId]',
            '/campaigns/[id]/dm/maps',
        ],
        open: { rail: 'battles' },
        related: [
            'dm-units-balance',
            'dm-battle-plan',
            'dm-battle-interface',
            'dm-soundboard',
        ],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-list' },
                    { kind: 'shot', id: 'battle-join' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-doors' },
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-fog-modes' },
                ],
            },
            {
                blocks: [
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-dm-tools' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-log' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-crit-setting' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'battle-music' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-maps-page' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-generate' },
                ],
            },
        ],
    },
    {
        slug: 'dm-battle-plan',
        area: 'battle',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/battles/[battleId]',
            '/campaigns/[id]/battles/[battleId]',
        ],
        open: { rail: 'battles' },
        related: ['dm-battle', 'dm-units-balance'],
        sections: [
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-plan-editor' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-plan-pending' },
                    { kind: 'p' },
                ],
            },
        ],
    },
    {
        slug: 'player-battle',
        area: 'battle',
        audience: 'player',
        pages: ['/campaigns/[id]/battles/[battleId]'],
        open: { rail: { dm: 'battles', player: 'battle' } },
        related: ['player-character-sheet', 'player-quickstart', 'dice-style'],
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'battle-join' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-initiative' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'battle-actions' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-map-controls' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-enemy-card' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-hero-card' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-battle-interface',
        area: 'battle',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/interface'],
        open: { rail: 'battles' },
        related: ['dm-battle', 'dm-world-interface'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-layout-menu' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-layout-editor' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-layout-actions' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
