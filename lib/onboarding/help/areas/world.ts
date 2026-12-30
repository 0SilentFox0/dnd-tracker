import type { HelpArticleDef } from '@/lib/onboarding/types';

export const WORLD_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-world-map', icon: 'maps',
        area: 'world',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/world'],
        open: { rail: 'world' },
        related: ['dm-world-terrain', 'dm-world-interface', 'player-world-map'],
        sections: [
            { icon: 'tools', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'world-toolbar' }] },
            {
                icon: 'footprint', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-travel' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-hero-eyes' },
                ],
            },
            { icon: 'show', blocks: [{ kind: 'p' }] },
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-marker-notes' },
                ],
            },
            {
                icon: 'scenario', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-bindings' },
                ],
            },
            {
                icon: 'time', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-sessions' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'layers', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-layers' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'overview', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-location-page' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'backgrounds', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-settlement-generator' },
                ],
            },
        ],
    },
    {
        slug: 'player-world-map', icon: 'world',
        area: 'world',
        audience: 'player',
        pages: ['/campaigns/[id]/world'],
        open: { rail: 'player-world' },
        related: ['player-acquaintances', 'player-journal'],
        sections: [
            {
                icon: 'maps', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-tile-phone' },
                ],
            },
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-player-notes' },
                ],
            },
            { icon: 'show', blocks: [{ kind: 'p' }] },
            {
                icon: 'footprint', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-player-trail' },
                ],
            },
            {
                icon: 'layers', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-player-layers' },
                ],
            },
        ],
    },
    {
        slug: 'dm-world-terrain', icon: 'tools',
        area: 'world',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/world'],
        open: { rail: 'world' },
        related: ['dm-world-map', 'dm-world-interface'],
        sections: [
            {
                icon: 'world', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-map-settings' },
                ],
            },
            {
                icon: 'tools', blocks: [
                    { kind: 'list', count: 6 },
                    { kind: 'shot', id: 'world-terrain-tools' },
                ],
            },
            {
                icon: 'dice', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-generator' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            { icon: 'save', blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-world-interface', icon: 'settings',
        area: 'world',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/world/interface'],
        open: { rail: 'world' },
        related: ['dm-world-map', 'dm-battle-interface'],
        sections: [
            {
                icon: 'help', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-map-settings' },
                ],
            },
            {
                icon: 'tools', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-interface-editor' },
                    { kind: 'list', count: 4 },
                ],
            },
            { icon: 'layers', blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { icon: 'world', blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
