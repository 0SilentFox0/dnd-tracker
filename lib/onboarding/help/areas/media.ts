import type { HelpArticleDef } from '@/lib/onboarding/types';

export const MEDIA_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-soundboard',
        area: 'media',
        audience: 'dm',
        pages: [
            '/campaigns/[id]/dm/show/[deckId]',
            '/campaigns/[id]/dm/battles/[battleId]',
            '/campaigns/[id]/battles/[battleId]',
        ],
        open: { rail: 'battles' },
        related: ['dm-scenario-show', 'dm-battle', 'campaign-call'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'battle-soundboard' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
];
