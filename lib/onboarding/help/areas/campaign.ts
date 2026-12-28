import type { HelpArticleDef } from '@/lib/onboarding/types';

export const CAMPAIGN_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-game-session',
        area: 'campaign',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/sessions/[sessionId]'],
        open: { rail: 'overview' },
        related: ['campaign-call', 'player-journal', 'dm-scenario-show'],
        sections: [
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'session-button' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'session-summary' },
                    { kind: 'p' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'call-join' },
                    { kind: 'link', href: '/help/campaign-call' },
                ],
            },
        ],
    },
    {
        slug: 'campaign-call',
        area: 'campaign',
        audience: 'all',
        pages: ['/campaigns/[id]'],
        open: { rail: 'overview' },
        related: ['dm-game-session', 'dm-soundboard'],
        sections: [
            { blocks: [{ kind: 'p' }] },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'call-join' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'call-battle-button' },
                ],
            },
            { blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-journal',
        area: 'campaign',
        audience: 'all',
        pages: ['/campaigns/[id]/journal'],
        open: { rail: 'journal' },
        related: ['dm-game-session', 'player-acquaintances'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'journal-filters' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'journal-track' },
                ],
            },
        ],
    },
    {
        slug: 'dm-acquaintances',
        area: 'campaign',
        audience: 'dm',
        pages: ['/campaigns/[id]/acquaintances'],
        open: { rail: 'acquaintances' },
        related: ['player-acquaintances', 'dm-scenario-show'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintance-create' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintance-journal' },
                ],
            },
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintances-hidden' },
                    { kind: 'shot', id: 'acquaintances-setting' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-acquaintances',
        area: 'campaign',
        audience: 'player',
        pages: ['/campaigns/[id]/acquaintances'],
        open: { rail: 'acquaintances' },
        related: ['player-journal', 'player-world-map'],
        sections: [
            {
                blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintances-player' },
                    { kind: 'p' },
                ],
            },
            { blocks: [{ kind: 'p' }] },
        ],
    },
];
