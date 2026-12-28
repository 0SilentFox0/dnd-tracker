import type { HelpArticleDef } from '@/lib/onboarding/types';

export const CAMPAIGN_ARTICLES: HelpArticleDef[] = [
    {
        slug: 'dm-game-session', icon: 'time',
        area: 'campaign',
        audience: 'dm',
        pages: ['/campaigns/[id]/dm/sessions/[sessionId]'],
        open: { rail: 'overview' },
        related: ['campaign-call', 'player-journal', 'dm-scenario-show'],
        sections: [
            { icon: 'help', blocks: [{ kind: 'p' }] },
            {
                icon: 'time', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'session-button' },
                    { kind: 'list', count: 3 },
                ],
            },
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'session-summary' },
                    { kind: 'p' },
                ],
            },
            {
                icon: 'sound', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'call-join' },
                    { kind: 'link', href: '/help/campaign-call' },
                ],
            },
        ],
    },
    {
        slug: 'campaign-call', icon: 'sound',
        area: 'campaign',
        audience: 'all',
        pages: ['/campaigns/[id]'],
        open: { rail: 'overview' },
        related: ['dm-game-session', 'dm-soundboard'],
        sections: [
            { icon: 'sound', blocks: [{ kind: 'p' }] },
            {
                icon: 'key', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'call-join' },
                    { kind: 'list', count: 4 },
                    { kind: 'shot', id: 'call-battle-button' },
                ],
            },
            { icon: 'overview', blocks: [{ kind: 'p' }, { kind: 'list', count: 3 }] },
            { icon: 'coins', blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-journal', icon: 'journal',
        area: 'campaign',
        audience: 'all',
        pages: ['/campaigns/[id]/journal'],
        open: { rail: 'journal' },
        related: ['dm-game-session', 'player-acquaintances'],
        sections: [
            {
                icon: 'journal', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'journal-filters' },
                ],
            },
            {
                icon: 'scenario', blocks: [
                    { kind: 'p' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'journal-track' },
                ],
            },
        ],
    },
    {
        slug: 'dm-acquaintances', icon: 'acquaintances',
        area: 'campaign',
        audience: 'dm',
        pages: ['/campaigns/[id]/acquaintances'],
        open: { rail: 'acquaintances' },
        related: ['player-acquaintances', 'dm-scenario-show'],
        sections: [
            {
                icon: 'tools', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintance-create' },
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintance-journal' },
                ],
            },
            {
                icon: 'show', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintances-hidden' },
                    { kind: 'shot', id: 'acquaintances-setting' },
                ],
            },
            { icon: 'trash', blocks: [{ kind: 'p' }] },
        ],
    },
    {
        slug: 'player-acquaintances', icon: 'acquaintances',
        area: 'campaign',
        audience: 'player',
        pages: ['/campaigns/[id]/acquaintances'],
        open: { rail: 'acquaintances' },
        related: ['player-journal', 'player-world-map'],
        sections: [
            {
                icon: 'acquaintances', blocks: [
                    { kind: 'p' },
                    { kind: 'shot', id: 'acquaintances-player' },
                    { kind: 'p' },
                ],
            },
            { icon: 'journal', blocks: [{ kind: 'p' }] },
        ],
    },
];
