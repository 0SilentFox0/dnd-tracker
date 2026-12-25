// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { d6poolCampaign } from './helpers/d6pool-campaign';

import type { Ability } from '@/lib/utils/abilities/schema';

vi.mock('@/lib/utils/rules/systems/meta', async (importOriginal) => {
    const { withD6poolMeta } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolMeta(await importOriginal());
});
vi.mock('next/navigation', () => ({
    useParams: () => ({ id: 'c1' }),
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
    usePathname: () => '/campaigns/c1',
    useSearchParams: () => new URLSearchParams(),
}));

let campaign: Awaited<ReturnType<typeof d6poolCampaign>>;

beforeAll(async () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    campaign = await d6poolCampaign();
    await import('@/components/systems/registry');
}, 120_000);

afterEach(cleanup);

/** 5e words in the message keys a screen shows and in the values an editor offers */
const FIVE_E =
    /exhaustion|armou?rClass|spellSave|spellSlot|\bslots?\b|pact|proficien|hitDice|hitDie|inspiration|strength|dexterity|constitution|intelligence|wisdom|charisma|\bsaves?\b|legendary|cantrip|shortRest|longRest/i;

const leaksIn = (root: HTMLElement) =>
    [
        ...root.innerHTML.matchAll(/\b[a-zA-Z]\w*(?:\.\w+)+\b/g),
    ]
        .map(([key]) => key)
        .filter((key) => FIVE_E.test(key));

async function wrapper() {
    const { campaignKeys } = await import('@/lib/hooks/campaigns/keys');

    const { TooltipProvider } = await import('@/components/ui/tooltip');

    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(campaignKeys.rules('c1'), campaign.rules);

    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <QueryClientProvider client={client}>
                <TooltipProvider>{children}</TooltipProvider>
            </QueryClientProvider>
        );
    };
}

const ABILITY: Ability = {
    id: 'a',
    name: 'Howl',
    trigger: { event: 'action' },
    effects: [{ kind: 'modifyStat', stat: 'speed', flat: 1 }],
};

describe('ability editor of the bare base', () => {
    it('offers no stat, flag, kind or variable of 5e', async () => {
        const { useAbilityComposition } = await import(
            '@/lib/hooks/abilities/useAbilityComposition'
        );

        const { result } = renderHook(() => useAbilityComposition('c1'), {
            wrapper: await wrapper(),
        });

        const offered = result.current;

        expect(
            [
                ...offered.stats,
                ...offered.flags,
                ...offered.variables,
                ...offered.kinds({ event: 'action' }),
                ...offered.kinds({ event: 'turnStart' }),
            ].filter((word) => FIVE_E.test(word))
        ).toEqual([]);
    });

    it('draws a panel without the words of 5e', async () => {
        const { AbilityPanel } = await import(
            '@/components/abilities/editor/AbilityPanel'
        );

        const { AbilityEditorProvider } = await import(
            '@/components/abilities/editor/editor-context'
        );

        const Wrapper = await wrapper();

        const { container } = render(
            <Wrapper>
                <AbilityEditorProvider
                    value={{ campaignId: 'c1', errorsByPath: {} }}
                >
                    <AbilityPanel
                        ability={ABILITY}
                        path="abilities.0"
                        actions={{ onChange: vi.fn() }}
                    />
                </AbilityEditorProvider>
            </Wrapper>
        );

        expect(leaksIn(container)).toEqual([]);
    });
});

describe('help of abbreviations in a campaign of the bare base', () => {
    it('explains no score, class of armour or save of 5e it does not have', async () => {
        const { AbbreviationsInfoDialog } = await import(
            '@/components/layout/AbbreviationsInfoDialog'
        );

        render(<AbbreviationsInfoDialog />, { wrapper: await wrapper() });
        fireEvent.click(screen.getByRole('button'));

        const dialog = screen.getByRole('dialog');

        expect(dialog.textContent).not.toContain('abbreviations.other');
        expect(dialog.textContent).not.toMatch(/gameTerms\.abilities\./);
        expect(dialog.textContent).not.toContain('statShorts.spellSaveDC');
        expect(dialog.textContent).not.toContain('statShorts.hitPoints');
    });
});

describe('loading skeletons', () => {
    it('carry no words of a rule system', async () => {
        const { CharacterSheetSkeleton } = await import(
            '@/components/character-profile/skeleton/CharacterSheetSkeleton'
        );

        const { UnitCardSkeleton } = await import(
            '@/components/units/skeleton/UnitCardSkeleton'
        );

        const { UnitPageSkeleton } = await import(
            '@/components/units/skeleton/UnitPageSkeleton'
        );

        const { UnitsListSkeleton } = await import(
            '@/components/units/skeleton/UnitsListSkeleton'
        );

        const { container } = render(
            <>
                <CharacterSheetSkeleton />
                <UnitCardSkeleton />
                <UnitPageSkeleton />
                <UnitsListSkeleton />
            </>
        );

        expect(leaksIn(container).filter((k) => !/^\d/.test(k))).toEqual([]);
        expect(container.textContent).not.toMatch(FIVE_E);
    });
});
