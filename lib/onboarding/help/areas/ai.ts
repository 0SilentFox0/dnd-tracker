import type { HelpArticleDef } from '@/lib/onboarding/types';

export const AI_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-ai', icon: 'ai',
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
            { icon: 'key', blocks: [{ kind: 'p' }, { kind: 'link', href: '/settings/ai' }] },
            { icon: 'journal', blocks: [{ kind: 'p' }] },
            { icon: 'show', blocks: [{ kind: 'p' }] },
            { icon: 'tools', blocks: [{ kind: 'p' }, { kind: 'shot', id: 'ai-api-tokens' }] },
            { icon: 'graph', blocks: [{ kind: 'p' }] },
        ],
    },
];
