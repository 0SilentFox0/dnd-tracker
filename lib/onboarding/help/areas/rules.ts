import type { HelpArticleDef } from '@/lib/onboarding/types';

export const RULES_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-rule-systems', icon: 'rules',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules', '/campaigns/new'],
        open: { rail: 'rules' },
        related: [
            'dm-scales',
            'dm-magic-payment',
            'dm-rules-share',
            'dm-rules-simulator',
            'player-rule-book',
            'dm-battle-interface',
        ],
        sections: [
            { icon: 'rules', blocks: [{ kind: 'p' }] },
            { icon: 'key', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'rules-system' }] },
            {
                icon: 'sheet', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-sheet' },
                ],
            },
            {
                icon: 'dice', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-test-dialog' },
                ],
            },
            {
                icon: 'spells', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-grim-spell' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'tree', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-advancement' },
                ],
            },
            {
                icon: 'anvil', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-grim-careers' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'campfire', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-downtime' },
                ],
            },
            {
                icon: 'skull', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-corruption' },
                ],
            },
            {
                icon: 'library', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-modules' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'tools', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-modules-review' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'settings', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-mechanic-editor' },
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'time', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 5 },
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'maps', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-interface' },
                ],
            },
        ],
    },
    {
        slug: 'dm-scales', icon: 'scales',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules/[group]'],
        open: { rail: 'rules' },
        related: ['dm-magic-payment', 'dm-rules-share', 'dm-rule-systems'],
        sections: [
            {
                icon: 'help', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-scales-tab' },
                ],
            },
            {
                icon: 'settings', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'rules-scale-editor' },
                ],
            },
            { icon: 'trigger', blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { icon: 'sheet', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'sheet-scale' }] },
        ],
    },
    {
        slug: 'dm-magic-payment', icon: 'spells',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules/[group]'],
        open: { rail: 'rules' },
        related: ['dm-scales', 'dm-rule-systems'],
        sections: [
            {
                icon: 'spells', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 7 },
                    { kind: 'shot', id: 'rules-payments' },
                ],
            },
            {
                icon: 'coins', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-mana-prices' },
                    { kind: 'p' },
                ],
            },
            { icon: 'time', blocks: [{ kind: 'p' }] },
            { icon: 'dice', blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { icon: 'campfire', blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }] },
            {
                icon: 'key', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'rules-payment-switch' },
                    { kind: 'p' },
                ],
            },
            { icon: 'show', blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-rules-share', icon: 'exchange',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules'],
        open: { rail: 'rules' },
        related: ['dm-rule-systems', 'dm-scales', 'dm-ai'],
        sections: [
            {
                icon: 'exchange', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-exchange' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                icon: 'library', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-import' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-describe' },
                    { kind: 'p' },
                ],
            },
        ],
    },
    {
        slug: 'dm-rules-simulator', icon: 'dice',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules', '/campaigns/new'],
        open: { rail: 'rules' },
        related: ['dm-rule-systems', 'dm-magic-payment', 'dm-scales'],
        sections: [
            {
                icon: 'rules', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-presets' },
                ],
            },
            {
                icon: 'dice', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'rules-simulator' },
                ],
            },
            { icon: 'help', blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
    {
        slug: 'player-rule-book', icon: 'library',
        area: 'rules',
        audience: 'all',
        pages: ['/campaigns/[id]/rules'],
        open: { rail: { dm: 'rules', player: 'rule-book' } },
        related: ['dm-world-lore', 'dm-rule-systems', 'player-character-sheet'],
        sections: [
            {
                icon: 'rules', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-book-menu' },
                ],
            },
            {
                icon: 'library', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 5 },
                    { kind: 'shot', id: 'rules-book' },
                ],
            },
            { icon: 'journal', blocks: [{ kind: 'p' }, { kind: 'list', count: 5 }] },
            {
                icon: 'rules', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 5 },
                    { kind: 'p' },
                ],
            },
            { icon: 'show', blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-world-lore', icon: 'journal',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules/[group]'],
        open: { rail: 'rules' },
        related: ['player-rule-book', 'dm-rule-systems', 'dm-world-map'],
        sections: [
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'lore-editor' },
                ],
            },
            {
                icon: 'library', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 6 },
                    { kind: 'p' },
                ],
            },
            { icon: 'tools', blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { icon: 'show', blocks: [{ kind: 'p' }, { kind: 'p' }] },
        ],
    },
];
