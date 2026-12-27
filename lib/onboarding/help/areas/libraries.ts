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
        related: ['compendium-import', 'dm-units-balance', 'dm-rule-systems'],
        sections: [
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }] },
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
            { blocks: [{ kind: 'list', count: 4 }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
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
