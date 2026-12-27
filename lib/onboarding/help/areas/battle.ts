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
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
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
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'list', count: 3 },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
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
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
    {
        slug: 'player-battle',
        area: 'battle',
        audience: 'player',
        pages: ['/campaigns/[id]/battles/[battleId]'],
        related: ['player-character-sheet', 'player-quickstart', 'dice-style'],
        sections: [
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 4 },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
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
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
