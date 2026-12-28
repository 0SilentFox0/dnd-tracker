import type { HelpArticleDef } from '@/lib/onboarding/types';

export const AI_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-ai',
        area: 'ai',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/ai',
            '/campaigns/[id]/dm/assistant',
            '/settings/ai',
        ],
        open: { rail: 'ai' },
        related: ['dm-scenario-show', 'dm-rules-share', 'compendium-import'],
        sections: [
            { blocks: [{ kind: 'p' }, { kind: 'link', href: '/settings/ai' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }] },
            { blocks: [{ kind: 'p' }, { kind: 'shot', id: 'ai-api-tokens' }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
];
