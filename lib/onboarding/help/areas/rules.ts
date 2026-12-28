import type { HelpArticleDef } from '@/lib/onboarding/types';

export const RULES_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-rule-systems',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules', '/campaigns/new'],
        open: { rail: 'rules' },
        related: [
            'dm-scales',
            'dm-magic-payment',
            'dm-rules-share',
            'player-rule-book',
        ],
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'rules-system' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-sheet' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-test-dialog' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-grim-spell' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-advancement' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-grim-careers' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-downtime' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'grim-corruption' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-modules' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-modules-review' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-mechanic-editor' },
                    { kind: 'p' },
                    { kind: 'p' },
                ],
            },
        ],
    },
    {
        slug: 'dm-scales',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules/[group]'],
        open: { rail: 'rules' },
        related: ['dm-magic-payment', 'dm-rules-share', 'dm-rule-systems'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-scales-tab' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'rules-scale-editor' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'sheet-scale' }] },
        ],
    },
    {
        slug: 'dm-magic-payment',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules/[group]'],
        open: { rail: 'rules' },
        related: ['dm-scales', 'dm-rule-systems'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 7 },
                    { kind: 'shot', id: 'rules-payments' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-mana-prices' },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 4 }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'dm-rules-share',
        area: 'rules',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/rules'],
        open: { rail: 'rules' },
        related: ['dm-rule-systems', 'dm-scales', 'dm-ai'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-exchange' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-import' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-describe' },
                    { kind: 'p' },
                ],
            },
        ],
    },
    {
        slug: 'player-rule-book',
        area: 'rules',
        audience: 'all',
        pages: ['/campaigns/[id]/rules'],
        open: { rail: { dm: 'rules', player: 'rule-book' } },
        related: ['dm-rule-systems', 'player-character-sheet'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'rules-book-menu' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'rules-book' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
];
