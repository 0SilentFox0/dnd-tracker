import type { HelpArticleDef } from '@/lib/onboarding/types';

export const WORLD_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-world-map',
        area: 'world',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/world'],
        open: { rail: 'world' },
        related: ['dm-world-terrain', 'dm-world-interface', 'player-world-map'],
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'world-toolbar' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-travel' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-hero-eyes' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-marker-notes' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'scenario-bindings' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-sessions' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-layers' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-location-page' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-settlement-generator' },
                ],
            },
        ],
    },
    {
        slug: 'player-world-map',
        area: 'world',
        audience: 'player',
        pages: ['/campaigns/[id]/world'],
        open: { rail: 'player-world' },
        related: ['player-acquaintances', 'player-journal'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-tile-phone' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-player-notes' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-player-trail' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-player-layers' },
                ],
            },
        ],
    },
    {
        slug: 'dm-world-terrain',
        area: 'world',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/world'],
        open: { rail: 'world' },
        related: ['dm-world-map', 'dm-world-interface'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-map-settings' },
                ],
            },
            {
                blocks: [
                    { kind: 'list', count: 6 },
                    { kind: 'shot', id: 'world-terrain-tools' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-generator' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-world-interface',
        area: 'world',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/world/interface'],
        open: { rail: 'world' },
        related: ['dm-world-map', 'dm-battle-interface'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-map-settings' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'world-interface-editor' },
                    { kind: 'list', count: 3 },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
