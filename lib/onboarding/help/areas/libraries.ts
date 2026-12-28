import type { HelpArticleDef } from '@/lib/onboarding/types';

export const LIBRARIES_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-world', icon: 'world',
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
            { icon: 'races', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'lib-races' }] },
            {
                icon: 'skills', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'lib-skills' },
                    { kind: 'p' },
                ],
            },
            { icon: 'tree', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'lib-skill-tree' }] },
            {
                icon: 'spells', blocks: [
                    { kind: 'list', count: 3 },
                    { kind: 'shot', id: 'lib-artifact-set' },
                ],
            },
            {
                icon: 'library', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'lib-import-buttons' },
                ],
            },
        ],
    },
    {
        slug: 'compendium-import', icon: 'library',
        area: 'libraries',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/compendium'],
        open: { rail: 'compendium' },
        related: ['dm-world', 'dm-rule-systems'],
        sections: [
            { icon: 'library', blocks: [{ kind: 'p' }] },
            {
                icon: 'footprint', blocks: [
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'compendium-file' },
                ],
            },
            {
                icon: 'rules', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'compendium-categories' },
                ],
            },
            { icon: 'journal', blocks: [{ kind: 'p' }, { kind: 'p' }] },
            {
                icon: 'layers', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'compendium-editions' },
                ],
            },
            {
                icon: 'key', blocks: [
                    { kind: 'p' },
                    { kind: 'list', count: 3 },
                    { kind: 'p' },
                ],
            },
            { icon: 'show', blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
        ],
    },
];
