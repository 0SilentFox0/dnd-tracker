// @vitest-environment happy-dom

import type { ReactElement, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { d6poolCampaign } from './helpers/d6pool-campaign';
import { leaksOf } from './helpers/known-5e-leaks';

import { ParticipantSide } from '@/lib/constants/battle';
import type { BattleParticipant } from '@/types/battle';
import type { Unit } from '@/types/content/units';

vi.mock('@/lib/utils/rules/systems/meta', async (importOriginal) => {
    const { withD6poolMeta } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolMeta(await importOriginal());
});
vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

let campaign: Awaited<ReturnType<typeof d6poolCampaign>>;

let heroId: string;

beforeAll(async () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    campaign = await d6poolCampaign();
    ({ id: heroId } = await campaign.createHero());

    const { installUiModules } = await import('@/components/systems/lookup');

    const { D6POOL_UI } = await import('@/lib/__tests__/fixtures/d6pool/ui');

    installUiModules({ d6pool: D6POOL_UI });
    await import('@/components/systems/registry');
}, 120_000);

afterEach(cleanup);

/** 5e words in the message keys and labels a screen shows; next-intl returns keys in tests */
const FIVE_E =
    /exhaustion|armou?rClass|\bac\b|spell|level|initiative|proficien|hitDice|hitDie|inspiration|strength|dexterity|saves?\b|passives?\b|morale/i;

const shown = new Set<string>();

const ROW_WITH_DEFAULTS = {
    id: 'u1',
    name: 'Golem',
    level: 1,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 10,
    initiative: 0,
    speed: 30,
    maxHp: 17,
    proficiencyBonus: 2,
    attacks: [],
    immunities: [],
    knownSpells: [],
    avatar: null,
    cr: 3,
    xp: 700,
} as unknown as Unit;

async function d6pool() {
    const { ruleSystemOf } = await import('@/lib/utils/rules/systems');

    return ruleSystemOf(campaign.rules);
}

function collectLeaks(root: HTMLElement) {
    for (const [key] of [
        ...root.innerHTML.matchAll(/\b[a-zA-Z]\w*(?:\.\w+)+\b/g),
        ...(root.textContent ?? '').matchAll(/\bAC\b/g),
    ])
        if (FIVE_E.test(key)) shown.add(key);
}

async function renderSheet(tab: string) {
    const { CharacterProfile } = await import('@/components/character-profile');

    const { characterKeys } = await import('@/lib/hooks/characters/keys');

    const { campaignKeys } = await import('@/lib/hooks/campaigns/keys');

    const { ConfirmProvider } = await import('@/components/ui/confirm-dialog');

    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(
        characterKeys.sheet('c1', heroId),
        await campaign.run('sheet', { characterId: heroId }, heroId)
    );
    client.setQueryData(campaignKeys.rules('c1'), campaign.rules);

    const { container } = render(
        <CharacterProfile
            campaignId="c1"
            characterId={heroId}
            canEdit={false}
            initialTab={tab}
        />,
        {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    <ConfirmProvider>{children}</ConfirmProvider>
                </QueryClientProvider>
            ),
        }
    );

    await waitFor(() => screen.getByTestId('d6pool-sheet'));

    return container;
}

async function renderBattle(
    view: (participant: BattleParticipant) => ReactElement
) {
    const { fakeScene } = await import('@/lib/hooks/battle/__tests__/fake-scene');

    const { TooltipProvider } = await import('@/components/ui/tooltip');

    const { wrapper } = fakeScene({ system: 'd6pool' });

    const participant = await campaign.participantOf(heroId);

    return render(
        <TooltipProvider>
            {view(participant)}
        </TooltipProvider>,
        { wrapper }
    ).container;
}

describe('d6pool screens through the real UI registry', () => {
    it.each(['stats', 'combat', 'items', 'story', 'log'])(
        'shows the sheet of a created hero, tab %s',
        async (tab) => {
            const sheet = await renderSheet(tab);

            expect(screen.getByRole('heading', { name: 'Ada' })).toBeTruthy();
            expect(screen.getByTestId('d6pool-sheet')).toHaveTextContent('4');
            expect(
                screen.getByRole('button', { name: 'd6pool-roll' })
            ).toBeTruthy();
            expect(
                screen.queryByRole('tab', { name: 'characterProfile.tabs.magic' })
            ).toBeNull();
            collectLeaks(sheet);
        }
    );

    it('shows its own stats in the battle details of the hero', async () => {
        const { ParticipantDetails } = await import(
            '@/components/battle/participants/ParticipantDetails'
        );

        const details = await renderBattle((participant) => (
            <ParticipantDetails participant={participant} />
        ));

        expect(screen.getByTestId('d6pool-battle')).toHaveTextContent('4');
        collectLeaks(details);
    });

    it('shows the turn list and the states of the hero', async () => {
        const { ParticipantList } = await import(
            '@/components/battle/participants/ParticipantList'
        );

        const { HeroStatesPanel } = await import(
            '@/components/battle/participants/hero/HeroStatesPanel'
        );

        const hud = await renderBattle((participant) => (
            <>
                <ParticipantList side={ParticipantSide.ALLY} />
                <HeroStatesPanel hero={participant} round={1} />
            </>
        ));

        expect(hud.textContent).toContain('battle.hero.states.none');
        collectLeaks(hud);
    });

    it('shows a unit on the list, the page and the form preview without a foreign statblock', async () => {
        const { UnitCard } = await import(
            '@/components/units/list/card/UnitCard'
        );

        const { UnitPageHero } = await import(
            '@/components/units/page/UnitPageHero'
        );

        const { UnitPreviewCard } = await import(
            '@/components/units/form/preview/UnitPreviewCard'
        );

        const { ConfirmProvider } = await import(
            '@/components/ui/confirm-dialog'
        );

        const { unitPageModel } = await import('@/lib/utils/units/view/page-model');

        const system = await d6pool();

        const { container } = render(
            <ConfirmProvider>
                <UnitCard unit={ROW_WITH_DEFAULTS} campaignId="c1" system={system} />
                <UnitPageHero model={unitPageModel(ROW_WITH_DEFAULTS, system)} />
                <UnitPreviewCard data={ROW_WITH_DEFAULTS} system={system} />
            </ConfirmProvider>
        );

        expect(container.textContent?.match(/17/g)).toHaveLength(3);
        expect(container.innerHTML).not.toContain('gameTerms.abilities');
        collectLeaks(container);
    });

    it('shows the heroes on the dashboards with their hit points only', async () => {
        const { DmPartyCard } = await import(
            '@/components/campaigns/dashboard/DmPartyCard'
        );

        const { PlayerHeroCard } = await import(
            '@/components/campaigns/dashboard/PlayerHeroCard'
        );

        const { heroFigures } = await import(
            '@/lib/utils/characters/hero-figures'
        );

        const hero = {
            id: heroId,
            name: 'Ada',
            race: 'Human',
            class: '',
            avatar: null,
            status: 'active',
            reviewNote: null,
            seenLevel: 0,
            ...heroFigures(
                {
                    level: 1,
                    armorClass: 10,
                    speed: 30,
                    constitution: 10,
                    characteristics: { pool: 4 },
                },
                campaign.rules
            ),
        };

        const client = new QueryClient();

        const { campaignKeys } = await import('@/lib/hooks/campaigns/keys');

        client.setQueryData(campaignKeys.rules('c1'), campaign.rules);

        const { container } = render(
            <QueryClientProvider client={client}>
                <DmPartyCard campaignId="c1" party={[hero]} />
                <PlayerHeroCard
                    campaignId="c1"
                    data={{ hero, activeBattle: null, worldMap: null }}
                />
            </QueryClientProvider>
        );

        expect(screen.getAllByText('gameTerms.stats.wounds 10')).toHaveLength(2);
        collectLeaks(container);
    });

    it('shows no 5e words except the known leaks', () => {
        expect([...shown].sort()).toEqual(leaksOf('ui'));
    });
});
