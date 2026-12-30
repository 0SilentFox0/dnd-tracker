import type { HelpArticleDef } from '@/lib/onboarding/types';

export const BATTLE_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-units-balance', icon: 'units',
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
                icon: 'units', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'unit-lore' },
                ],
            },
            {
                icon: 'scales', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-balance' },
                    { kind: 'p' },
                ],
            },
            { icon: 'sheet', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'battle-reserve' }] },
        ],
    },
    {
        slug: 'dm-battle', icon: 'battle',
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
                icon: 'battle', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-list' },
                    { kind: 'shot', id: 'battle-join' },
                ],
            },
            {
                icon: 'maps', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-doors' },
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-fog-modes' },
                ],
            },
            {
                icon: 'time', blocks: [
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-dm-tools' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-log' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-crit-setting' },
                ],
            },
            { icon: 'music', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'battle-music' }] },
            {
                icon: 'library', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-maps-page' },
                ],
            },
            {
                icon: 'world', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-generate' },
                ],
            },
        ],
    },
    {
        slug: 'dm-battle-plan', icon: 'journal',
        area: 'battle',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/battles/[battleId]',
            '/campaigns/[id]/battles/[battleId]',
        ],
        open: { rail: 'battles' },
        related: ['dm-battle', 'dm-units-balance'],
        sections: [
            { icon: 'journal', blocks: [{ kind: 'p' }] },
            {
                icon: 'trigger', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'battle-plan-editor' },
                ],
            },
            {
                icon: 'time', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-plan-pending' },
                    { kind: 'p' },
                ],
            },
        ],
    },
    {
        slug: 'player-battle', icon: 'battle',
        area: 'battle',
        audience: 'player',
        pages: ['/campaigns/[id]/battles/[battleId]'],
        open: { rail: { dm: 'battles', player: 'battle' } },
        related: ['player-character-sheet', 'player-quickstart', 'dice-style'],
        sections: [
            { icon: 'key', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'battle-join' }] },
            {
                icon: 'time', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-initiative' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'battle-actions' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-map-controls' },
                ],
            },
            {
                icon: 'spells', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-enemy-card' },
                ],
            },
            {
                icon: 'skills', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-hero-card' },
                ],
            },
            { icon: 'skull', blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-battle-interface', icon: 'settings',
        area: 'battle',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/interface'],
        open: { rail: 'battles' },
        related: ['dm-battle', 'dm-world-interface'],
        sections: [
            {
                icon: 'help', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-layout-menu' },
                ],
            },
            {
                icon: 'maps', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-layout-editor' },
                    { kind: 'list', count: 4 },
                ],
            },
            { icon: 'tools', blocks: [{ kind: 'list', count: 4 }] },
            { icon: 'layers', blocks: [{ kind: 'p' }, { kind: 'p' }] },
            {
                icon: 'settings', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-layout-style' },
                ],
            },
            {
                icon: 'save', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-layout-actions' },
                    { kind: 'list', count: 3 },
                ],
            },
            { icon: 'battle', blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
