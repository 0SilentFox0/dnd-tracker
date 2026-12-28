import type { HelpArticleDef } from '@/lib/onboarding/types';

export const LIBRARIES_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-world',
        area: 'libraries',
        audience: 'all',
        pages: [
            '/campaigns/[id]/dm/races',
            '/campaigns/[id]/dm/classes',
            '/campaigns/[id]/dm/spells',
            '/campaigns/[id]/dm/artifacts',
            '/campaigns/[id]/dm/system/skills',
            '/campaigns/[id]/dm/system/skill-trees',
        ],
        open: { rail: 'races' },
        related: ['compendium-import', 'dm-units-balance', 'dm-rule-systems'],
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'lib-races' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'lib-skills' },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'lib-skill-tree' }] },
            {
                blocks: [
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'lib-artifact-set' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'lib-import-buttons' },
                ],
            },
        ],
    },
    {
        slug: 'compendium-import',
        area: 'libraries',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/compendium'],
        open: { rail: 'compendium' },
        related: ['dm-world', 'dm-rule-systems'],
        sections: [
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'compendium-file' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'compendium-categories' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'compendium-editions' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
        ],
    },
];
