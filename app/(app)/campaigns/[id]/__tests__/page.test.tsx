import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CampaignDetailPage from '../page';

import '@/lib/test/install-systems';

const h = vi.hoisted(() => ({
    props: {} as Record<string, Record<string, unknown>>,
    data: {} as Record<string, unknown>,
}));

function part(name: string) {
    return function Part(props: { children?: ReactNode }) {
        h.props[name] = props as Record<string, unknown>;

        return <div data-part={name}>{props.children}</div>;
    };
}

vi.mock('@/lib/server/systems/registry', () => ({}));
vi.mock('@/lib/server/campaigns/pages/load-campaign-page', () => ({
    loadCampaignPage: async () => h.data,
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'en',
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: async () => (key: string) => key,
}));
vi.mock('@/lib/i18n/scopes/route-scope', () => ({ RouteScope: part('scope') }));
vi.mock('@/lib/hooks/onboarding', () => ({
    onboardingKeys: { campaign: (id: string) => ['onboarding', id] },
}));
vi.mock('@/lib/providers/prefetched-query', () => ({
    PrefetchedQuery: part('prefetched'),
}));
vi.mock('@/components/layout/GameShell', () => ({ GameShell: part('shell') }));
vi.mock('@/components/campaigns/CampaignNotice', () => ({
    CampaignNotice: part('notice'),
}));
vi.mock('@/components/campaigns/dashboard/CampaignRecentSession', () => ({
    CampaignRecentSession: part('recent'),
}));
vi.mock('@/components/campaigns/dashboard/CampaignWorldPreview', () => ({
    CampaignWorldPreview: part('world'),
}));
vi.mock('@/components/campaigns/dashboard/DashboardGroups', () => ({
    DashboardGroups: part('groups'),
}));
vi.mock('@/components/campaigns/dashboard/DashboardHero', () => ({
    DashboardHero: part('hero'),
}));
vi.mock('@/components/campaigns/dashboard/DashboardMembersPanel', () => ({
    DashboardMembersPanel: part('members'),
}));
vi.mock('@/components/campaigns/dashboard/DashboardNotices', () => ({
    DashboardNotices: part('notices'),
}));
vi.mock('@/components/campaigns/dashboard/DmPartyCard', () => ({
    DmPartyCard: part('party'),
}));
vi.mock('@/components/campaigns/dashboard/DmPrepPanel', () => ({
    DmPrepPanel: part('prep'),
}));
vi.mock('@/components/campaigns/dashboard/PlayerHeroSection', () => ({
    PlayerHeroSection: part('player-hero'),
}));
vi.mock('@/components/onboarding/DemoTourMenu', () => ({
    DemoTourMenu: part('tour'),
}));
vi.mock('@/components/onboarding/OnboardingChecklist', () => ({
    OnboardingChecklist: part('checklist'),
}));
vi.mock('../active-quests-panel', () => ({
    ActiveQuestsPanel: part('quests'),
}));

const campaign = {
    id: 'c',
    kind: 'campaign',
    rules: { system: { key: 'homm' } },
    dmUserId: 'dm',
    demoOwnerId: null as string | null,
    inviteCode: 'CODE',
    mapLibraryEnabled: false,
    acquaintancesEnabled: true,
    members: [],
};

const dmData = {
    party: [],
    pendingDrafts: 3,
    latestSession: null,
    lastGameSession: null,
    worldMap: { id: 'dm-map' },
};

const load = (over: Record<string, unknown> = {}) => {
    h.data = {
        campaign,
        isDM: true,
        user: { id: 'dm' },
        isTemplate: false,
        hasMembership: true,
        showDmBlocks: true,
        dm: dmData,
        player: null,
        onboarding: { done: [] },
        ...over,
    };
};

const draw = async () => {
    const html = renderToStaticMarkup(
        await CampaignDetailPage({ params: Promise.resolve({ id: 'c' }) })
    );

    return {
        html,
        parts: [...html.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]),
    };
};

const FRAME = ['scope', 'shell', 'notice', 'hero', 'notices'];

beforeEach(() => {
    h.props = {};
});

describe('CampaignDetailPage blocks', () => {
    it('DM: party, side column, map, members, checklist, groups', async () => {
        load();

        const { html, parts } = await draw();

        expect(parts).toEqual([
            ...FRAME,
            'party',
            'quests',
            'prep',
            'recent',
            'world',
            'members',
            'prefetched',
            'checklist',
            'groups',
        ]);
        expect(html).toContain('lg:col-span-8');
        expect(h.props.world).toMatchObject({
            href: '/campaigns/c/dm/world',
            worldMap: { id: 'dm-map' },
        });
        expect(h.props.members).toMatchObject({ narrow: true, userId: 'dm' });
        expect(h.props.groups).toMatchObject({
            pendingDrafts: 3,
            layout: { hostsDmBlocks: true },
        });
        expect(h.props.hero).toMatchObject({
            campaign: { inviteCode: 'CODE' },
            state: { isDM: true, isOwner: true, isTemplate: false },
        });
        expect(h.props.prefetched).toMatchObject({
            queryKey: ['onboarding', 'c'],
            data: { done: [] },
        });
    });

    it('DM whose dashboard data failed to load keeps members and groups', async () => {
        load({ dm: null });

        expect((await draw()).parts).toEqual([
            ...FRAME,
            'members',
            'prefetched',
            'checklist',
            'groups',
        ]);
        expect(h.props.members).toMatchObject({ narrow: false });
        expect(h.props.groups).toMatchObject({
            pendingDrafts: 0,
            layout: { hostsDmBlocks: false },
        });
    });

    it('player: hero card, quests and the map when there is one', async () => {
        const player = {
            hero: null,
            activeBattle: { battleId: 'b' },
            worldMap: { id: 'map' },
        };

        const asPlayer = {
            isDM: false,
            user: { id: 'p' },
            showDmBlocks: false,
            dm: null,
        };

        load({ ...asPlayer, player });
        expect((await draw()).parts).toEqual([
            ...FRAME,
            'player-hero',
            'quests',
            'world',
            'prefetched',
            'checklist',
        ]);
        expect(h.props.world).toMatchObject({
            href: '/campaigns/c/world',
            flush: true,
        });
        expect(
            (h.props.hero.heroItems as { id: string }[]).map((i) => i.id)
        ).toEqual(['battle', 'world', 'character']);

        load({ ...asPlayer, player: { ...player, worldMap: null } });
        expect((await draw()).parts).not.toContain('world');
    });

    it('template: groups over the full width, no members or checklist', async () => {
        load({
            campaign: { ...campaign, kind: 'template' },
            isTemplate: true,
            hasMembership: false,
            showDmBlocks: false,
            dm: null,
        });

        const { html, parts } = await draw();

        expect(parts).toEqual([...FRAME, 'groups']);
        expect(html).toContain('[&amp;&gt;*]:h-full lg:col-span-12');
        expect(html).not.toContain('lg:col-span-8');
    });

    it('demo copy: checklist first, tour instead of members, no invite code', async () => {
        load({ campaign: { ...campaign, demoOwnerId: 'dm' } });

        expect((await draw()).parts).toEqual([
            ...FRAME,
            'prefetched',
            'checklist',
            'party',
            'quests',
            'prep',
            'recent',
            'world',
            'tour',
            'groups',
        ]);
        expect(h.props.hero).toMatchObject({
            campaign: { inviteCode: null },
            state: { isDemoCopy: true },
        });
    });
});
