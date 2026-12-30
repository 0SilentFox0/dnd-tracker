// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRulesBuilder } from '../builder-context';
import { RuleGroupPage } from '../RuleGroupPage';
import { RulesBuilderProvider } from '../RulesBuilder';
import { RulesDashboard } from '../RulesDashboard';

import '@/components/systems/registry';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import { ScaleSchema } from '@/lib/utils/rules/scales/schema';

const save = vi.fn().mockResolvedValue(DEFAULT_RULES);

let stored = DEFAULT_RULES;

let search = new URLSearchParams();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    usePathname: () => '/rules/survival',
    useSearchParams: () => search,
    notFound: () => {
        throw new Error('notFound');
    },
}));
vi.mock('@/lib/hooks/campaigns/rules/useRemoveCustomCondition', () => ({
    useRemoveCustomCondition: () => ({
        remove: vi.fn(),
        isPending: false,
        usage: null,
        closeUsage: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignModules', () => ({
    useCampaignModules: () => ({
        toggles: [],
        toggle: vi.fn(),
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useRulesHistory', () => ({
    useRulesHistory: () => ({
        list: { versions: [], isLoading: false, error: null },
        preview: { isLoading: false, error: null },
        restore: { isPending: false, isStale: false },
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: stored, isLoading: false }),
    useUpdateCampaignRules: () => ({ mutateAsync: save, isPending: false }),
}));

beforeEach(() => {
    mockMatchMedia(false);
    save.mockClear();
    stored = DEFAULT_RULES;
    search = new URLSearchParams();
});

afterEach(cleanup);

const renderBuilder = (ui: React.ReactNode) =>
    renderWithConfirm(
        <RulesBuilderProvider campaignId="c1">{ui}</RulesBuilderProvider>
    );

const openDeathSaves = () =>
    fireEvent.click(
        screen.getByRole('button', { name: 'rulesDeathSaves.label' })
    );

/** The results load on the first query */
const resultsList = () =>
    waitFor(() => {
        const list = document.querySelector<HTMLElement>(
            '[data-slot="rules-results"]'
        );

        expect(list).not.toBeNull();

        return list as HTMLElement;
    });

describe('RulesDashboard', () => {
    it('lists group cards linking to their pages and hides empty groups', () => {
        renderBuilder(<RulesDashboard />);

        const combat = screen.getByRole('link', {
            name: /rulesBuilder\.groups\.combat/,
        });

        expect(combat).toHaveAttribute('href', '/campaigns/c1/dm/rules/combat');
        expect(
            screen.getByRole('link', { name: /rulesBuilder\.groups\.advanced/ })
        ).toBeTruthy();
        expect(
            within(combat).getByText('rulesBuilder.groups.combatHint')
        ).toBeTruthy();
        expect(
            document.querySelector('[data-slot="rules-unsaved"]')
        ).toBeNull();
    });

    it('search narrows to matching rules with links into their subgroup', async () => {
        renderBuilder(<RulesDashboard />);

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'deathSaves' },
        });

        const results = await resultsList();

        const links = within(results).getAllByRole('link');

        expect(links.length).toBeGreaterThan(0);
        expect(links[0]?.getAttribute('href')).toContain(
            '/campaigns/c1/dm/rules/survival?section='
        );
    });

    const tile = () =>
        document.querySelector<HTMLElement>('[data-slot="rules-interface"]');

    const tileHrefs = () =>
        within(tile() as HTMLElement)
            .getAllByRole('link')
            .map((link) => link.getAttribute('href'));

    const editors = [
        '/campaigns/c1/dm/interface',
        '/campaigns/c1/dm/world/interface',
    ];

    it('has a tile with both interface editors instead of a header button', () => {
        renderBuilder(<RulesDashboard />);

        expect(tileHrefs()).toEqual(editors);
        expect(
            document.querySelectorAll('header a[href$="interface"]')
        ).toHaveLength(0);
    });

    it.each(['title', 'hint', 'battleHint', 'world'])(
        'finds the interface tile by its %s',
        (key) => {
            renderBuilder(<RulesDashboard />);

            fireEvent.change(screen.getByRole('searchbox'), {
                target: { value: `builder.interface.${key}` },
            });

            expect(tileHrefs()).toEqual(editors);
        }
    );

    it('has separate slim cards for modules and mechanics', () => {
        renderBuilder(<RulesDashboard />);

        for (const group of ['modules', 'mechanics']) {
            const card = screen.getByRole('link', {
                name: new RegExp(`rulesBuilder\\.groups\\.${group}`),
            });

            expect(card).toHaveAttribute(
                'href',
                `/campaigns/c1/dm/rules/${group}`
            );
            expect(
                card.querySelector('[data-slot="rule-group-art"]')
            ).toBeNull();
        }
    });

    it('sizes art cards by a spacer, so the text is never squeezed', () => {
        renderBuilder(<RulesDashboard />);

        const card = screen.getByRole('link', {
            name: /rulesBuilder\.groups\.combat/,
        });

        expect(
            card.querySelector('[data-slot="rule-group-ratio"]')
        ).not.toBeNull();
        expect(card.className).not.toContain('aspect-');
    });

    it('finds the ready mechanic by its name', async () => {
        renderBuilder(<RulesDashboard />);

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'counterBlow.name' },
        });

        const results = await resultsList();

        expect(
            within(results)
                .getAllByRole('link')
                .map((link) => link.getAttribute('href'))
        ).toContain('/campaigns/c1/dm/rules/mechanics?section=customMechanics');
    });

    const hrefsFor = async (query: string) => {
        renderBuilder(<RulesDashboard />);

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: query },
        });

        return within(await resultsList())
            .getAllByRole('link')
            .map((link) => link.getAttribute('href'));
    };

    const scalesTab =
        '/campaigns/c1/dm/rules/mechanics?section=customMechanics&tab=scales';

    it('finds a ready scale by its translated name', async () => {
        expect(await hrefsFor('readyScales.courage')).toContain(scalesTab);
    });

    it("finds the DM's own scale by its name", async () => {
        const scale = ScaleSchema.parse({
            ...READY_SCALES.courage.build(3),
            id: 'thirst',
            ready: undefined,
            name: 'Parching thirst',
        });

        stored = { ...DEFAULT_RULES, scales: { list: [scale] } };

        expect(await hrefsFor('parching')).toEqual([scalesTab]);
    });

    it('says so when nothing matches', async () => {
        renderBuilder(<RulesDashboard />);

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'zzzzqqq' },
        });

        expect(
            await screen.findByText('rulesBuilder.builder.noResults')
        ).toBeTruthy();
    });
});

function EnemyProbe({ id }: { id: string }) {
    const { value, set } = useRulesBuilder().enemyChoice;

    return (
        <button
            key={id}
            type="button"
            onClick={() => set((prev) => ({ ...prev, source: 'list' }))}
        >
            {id}:{value.source}
        </button>
    );
}

describe('the simulator choice', () => {
    it('outlives a change of the rules page', () => {
        const page = (id: string) => (
            <RulesBuilderProvider campaignId="c1">
                <EnemyProbe key={id} id={id} />
            </RulesBuilderProvider>
        );

        const { rerender } = renderWithConfirm(page('dashboard'));

        fireEvent.click(screen.getByRole('button', { name: 'dashboard:auto' }));
        rerender(<ConfirmProvider>{page('group')}</ConfirmProvider>);

        expect(
            screen.getByRole('button', { name: 'group:list' })
        ).toBeTruthy();
    });
});

describe('RuleGroupPage', () => {
    it('opens the Scales tab a search result names', async () => {
        search = new URLSearchParams('section=customMechanics&tab=scales');
        renderBuilder(<RuleGroupPage group="mechanics" />);

        expect(
            await screen.findByText('rulesBuilder.scales.yours')
        ).toBeTruthy();
    });

    it('enables save and discard only after a change; discard reverts', () => {
        renderBuilder(<RuleGroupPage group="survival" />);

        expect(
            screen.getByRole('navigation', {
                name: 'rulesBuilder.builder.menu',
            })
        ).toBeTruthy();

        const save = () =>
            screen.getByRole('button', { name: 'common.actions.save' });

        expect(save()).toBeDisabled();

        openDeathSaves();
        fireEvent.click(
            screen.getByRole('switch', { name: 'rulesDeathSaves.enabled' })
        );

        expect(save()).toBeEnabled();
        expect(screen.getByRole('status')).toHaveTextContent(
            'rulesBuilder.builder.unsaved'
        );
        expect(
            document.querySelector('[data-slot="rules-changes"]')
        ).not.toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'rulesBuilder.builder.discard' })
        );

        expect(save()).toBeDisabled();
        expect(
            document.querySelector('[data-slot="rules-changes"]')
        ).toBeNull();
    });

    it('lists current on/off values of the subgroup in Effects', () => {
        renderBuilder(<RuleGroupPage group="combat" />);

        // the group opens on the actions of a turn
        fireEvent.click(
            screen.getByRole('button', {
                name: /rules\.mechanics\.criticals\.label/,
            })
        );

        const effects = document.querySelector<HTMLElement>(
            '[data-slot="rules-effects"]'
        );

        expect(effects).not.toBeNull();
        expect(
            within(effects as HTMLElement).getByText(
                'rules.sections.criticals.doubleDice'
            )
        ).toBeTruthy();
    });

    it('save sends the changed section', async () => {
        renderBuilder(<RuleGroupPage group="survival" />);

        openDeathSaves();
        fireEvent.click(
            screen.getByRole('switch', { name: 'rulesDeathSaves.enabled' })
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
        expect(save.mock.calls[0]?.[0]).toHaveProperty('deathSaves');
    });

    it('lists the hit dice of a long rest after what modules add to resources', () => {
        search = new URLSearchParams('section=outOfCombat');
        renderBuilder(<RuleGroupPage group="world" />);

        const switches = () =>
            screen
                .getAllByRole('switch')
                .map((el) => el.id)
                .filter((id) => /rules-(ooc|inspiration)|ooc/.test(id));

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'rules.sections.outOfCombat.persistResources',
            })
        );

        expect(switches()).toMatchInlineSnapshot(`
          [
            "rules-ooc-persistResources",
            "rules-ooc-xp",
            "rules-ooc-inspiration",
            "rules-ooc-hit-dice",
          ]
        `);
    });

    it('notes an item that depends on a switched-off rule and links to it', () => {
        search = new URLSearchParams('section=outOfCombat');
        renderBuilder(<RuleGroupPage group="world" />);

        const notes = document.querySelector<HTMLElement>(
            '[data-slot="rules-dependencies"]'
        );

        expect(notes).not.toBeNull();
        expect(within(notes as HTMLElement).getByRole('link')).toHaveAttribute(
            'href',
            '/campaigns/c1/dm/rules/world?section=outOfCombat'
        );

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'rules.sections.outOfCombat.persistResources',
            })
        );

        expect(
            document.querySelector('[data-slot="rules-dependencies"]')
        ).toBeNull();
    });

    it('opens the world group with the lore, outside the rules form', () => {
        renderBuilder(<RuleGroupPage group="world" />);

        expect(
            screen.getByRole('button', { name: 'rulesBuilder.lore.title' })
        ).toHaveAttribute('aria-current', 'true');
        expect(document.querySelector('.hud-form')).toBeNull();
    });

    it('404s for a group the composition does not have', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        expect(() =>
            renderBuilder(<RuleGroupPage group={'nope' as never} />)
        ).toThrow('notFound');
    });
});
