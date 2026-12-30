// @vitest-environment happy-dom

import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture, withSheet } from './sheet-fixture';

import '@/lib/test/install-systems';

const h = vi.hoisted(() => ({
    replace: vi.fn(),
    editorMounts: 0,
    useDmCharacterEditorStub: () => {
        h.editorMounts += 1;

        return {
            ready: true,
            form: {
                formData: { basicInfo: {}, spellcasting: {} },
                basicInfo: { data: { level: 30 }, set: vi.fn() },
                abilityScores: { data: { strength: 10 }, set: vi.fn() },
                combatStats: { data: {}, set: vi.fn() },
                skills: { data: {}, handlers: {} },
                abilities: { data: {}, set: vi.fn() },
                spellcasting: { data: { knownSpells: [] }, set: vi.fn() },
                status: { isLoading: false, error: null },
                actions: { handleSubmit: vi.fn(), setFormData: vi.fn() },
            },
            equipped: {},
            setEquipped: vi.fn(),
            artifacts: [],
            options: { members: [], races: [], membersLoading: false },
            dmActions: { levelUp: vi.fn(), remove: vi.fn() },
        };
    },
    sheetQuery: {
        data: null as unknown,
        isPending: false,
        isError: false,
        error: null,
        refetch: () => {},
    },
}));

vi.mock('@/lib/hooks/account', async (orig) => ({
    ...(await orig<object>()),
    useDiceStyle: () => ({ style: {}, saved: null, isLoading: false }),
}));
vi.mock('@/lib/hooks/notifications', () => ({
    useSeenOnOpen: () => new Set<string>(),
    useNotifications: () => ({ data: undefined }),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: h.replace, push: vi.fn() }),
    useParams: () => ({ id: 'c1' }),
}));
vi.mock('@/systems/wfrp/ui/equipment/EquippedArmourSummary', () => ({
    EquippedArmourSummary: () => <div data-testid="wfrp-equipped-summary" />,
}));
vi.mock('@/systems/d20/hooks/classes', async (orig) => ({
    ...(await orig<object>()),
    useClassMode: () => ({
        enabled: false,
        classes: [],
        byId: {},
        pending: false,
    }),
}));
vi.mock('@/systems/skilltrees/ui/progression', () => ({
    ProgressionPanel: () => <div>прокачка</div>,
    LevelUpOverlay: () => null,
}));
vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystemSelection: () => undefined,
    useCampaignRules: () => ({ data: undefined }),
    useCampaignScales: () => [],
}));
vi.mock('@/systems/skilltrees/hooks', async (orig) => ({
    ...(await orig<object>()),
    useCharacterProgression: () => ({ view: null }),
    useLevelUpCelebration: () => ({ celebration: null, dismiss: () => {} }),
}));
vi.mock('@/lib/hooks/characters/inventory/useStash', async (orig) => ({
    ...(await orig<object>()),
    useStash: () => ({
        data: { purse: { gp: 0, sp: 0, cp: 0 }, items: [], artifacts: [] },
        isPending: false,
        isError: false,
    }),
    useStashAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useInventoryLog: () => ({ data: { pages: [] }, isPending: false }),
    useFreeArtifacts: () => ({ data: [] }),
}));
vi.mock('@/lib/hooks/characters/editor/useDmCharacterEditor', () => ({
    useDmCharacterEditor: () => h.useDmCharacterEditorStub(),
}));
vi.mock('@/lib/hooks/characters/useCharacterRoster', () => ({
    useCharacterRoster: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/lib/hooks/characters/editor/useCharacterGoals', () => ({
    useCharacterGoals: () => ({ save: vi.fn(), isPending: false }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useCharacterRoster: () => ({ data: [], isLoading: false }),
    useTransferArtifact: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useSheetRoll: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useSlotToggle: () => ({ setCurrent: vi.fn(), isPending: false }),
    useStashAction: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCharacterSheet: () => h.sheetQuery,
    useDmCharacterEditor: () => h.useDmCharacterEditorStub(),
}));
vi.mock('@/components/character-profile/tabs/BasicEditTab', () => ({
    BasicEditTab: () => <div>основне</div>,
}));

import { CharacterProfile } from '@/components/character-profile';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';

describe('CharacterProfile — перегляд', () => {
    beforeEach(() => {
        h.sheetQuery.data = sheetFixture;
        h.replace.mockClear();
        mockMatchMedia(false);
    });

    afterEach(cleanup);

    it('вкладка вмінь зветься «Шлях» і для героя з класами, і для героя з деревом', () => {
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit={false} />
        );
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.traits' })
        ).toBeTruthy();
        expect(
            screen.queryByRole('tab', { name: 'characterProfile.tabs.skills' })
        ).toBeNull();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.stats' })
        ).toHaveAttribute('data-state', 'active');

        cleanup();
        h.sheetQuery.data = {
            ...sheetFixture,
            classProgression: [
                {
                    classId: 'f',
                    className: 'Fighter',
                    color: null,
                    subclasses: [],
                    subclassLevel: null,
                    rows: [],
                },
            ],
        };
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit={false} />
        );

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.traits' })
        ).toBeTruthy();
    });

    it('hero: імʼя, HP, AC, Влуч, Майст', () => {
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit={false} />
        );

        expect(screen.getByRole('heading', { name: 'Ліра' })).toBeTruthy();
        expect(
            screen.getByLabelText(
                'characterProfile.hero.vitalsTotal {"label":"HP","total":300}',
                {
                    selector: 'button',
                }
            )
        ).toBeTruthy();
        expect(screen.getByLabelText('AC')).toHaveTextContent('17');
        expect(
            screen.getByLabelText('characterProfile.hero.toHit')
        ).toHaveTextContent('+13');
        expect(
            screen.getByLabelText('characterProfile.hero.proficiency')
        ).toHaveTextContent('+9');
        expect(
            screen.getByLabelText('gameTerms.stats.initiative')
        ).toHaveTextContent('4');
        expect(
            screen.getByLabelText('gameTerms.stats.initiative')
        ).not.toHaveTextContent('+4');
    });

    it('бойова вкладка: ініціатива без знака', () => {
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="combat"
            />
        );

        expect(
            screen.getByText('gameTerms.stats.initiative').parentElement
        ).toHaveTextContent(/^gameTerms\.stats\.initiative4$/);
    });

    it('таба з URL; перемикання пише ?tab= без запиту на сервер', () => {
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="magic"
            />
        );

        const replaceState = vi.spyOn(window.history, 'replaceState');

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.magic' })
        ).toHaveAttribute('data-state', 'active');
        fireEvent.mouseDown(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        );
        expect(replaceState).toHaveBeenCalledWith(
            null,
            '',
            expect.stringMatching(/\?tab=items$/)
        );
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        ).toHaveAttribute('data-state', 'active');
        expect(h.replace).not.toHaveBeenCalled();
    });

    it('зміна initialTab (перехід за посиланням тосту) перемикає вкладку', () => {
        const ui = (tab: string) => (
            <ConfirmProvider>
                <CharacterProfile
                    campaignId="c"
                    characterId="ch"
                    canEdit={false}
                    initialTab={tab}
                />
            </ConfirmProvider>
        );

        const { rerender } = render(ui('combat'));

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.combat' })
        ).toHaveAttribute('data-state', 'active');

        rerender(ui('items'));

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        ).toHaveAttribute('data-state', 'active');
    });

    it('старе ?tab=stash відкриває «Інвентар»; вкладки «Підсумок» немає', () => {
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="stash"
            />
        );

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        ).toHaveAttribute('data-state', 'active');
        expect(
            screen.queryByRole('tab', { name: 'characterProfile.tabs.stash' })
        ).toBeNull();
    });

    it('атака: влучання і середня шкода, розкладка за тапом', () => {
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="combat"
            />
        );

        const row = within(
            screen.getByText('Довгий лук').parentElement as HTMLElement
        );

        const hit = row.getByRole('button', { name: /hitShort/ });

        const damage = row.getByRole('button', { name: /combat\.damage/ });

        expect(hit).toHaveTextContent('+13');
        expect(damage).toHaveTextContent('≈68');
        fireEvent.click(hit);
        expect(screen.getAllByText('Майстерність').length).toBeGreaterThan(0);
        fireEvent.click(damage);
        expect(screen.getByText('Рівень + 6d8+1d6')).toBeTruthy();
    });

    describe('a system without attacks and armour class', () => {
        const open = (patch: Parameters<typeof withSheet>[0] = {}) => {
            h.sheetQuery.data = withSheet({ system: 'wfrp', ...patch });
            renderWithConfirm(
                <CharacterProfile
                    campaignId="c"
                    characterId="ch"
                    canEdit={false}
                    initialTab="combat"
                />
            );
        };

        const tab = () =>
            screen.queryByRole('tab', { name: 'characterProfile.tabs.combat' });

        it('has no combat tab while nothing fills it', () => {
            open();
            expect(tab()).toBeNull();
            expect(
                screen.getByRole('tab', { name: 'characterProfile.tabs.stats' })
            ).toHaveAttribute('data-state', 'active');
        });

        it('shows the tab with the immunities of the hero', () => {
            open({ immunities: ['Fear'] });
            expect(tab()).toHaveAttribute('data-state', 'active');
            expect(screen.getByText('Fear')).toBeTruthy();
        });
    });

    it('без атак — порожній стан і «—» у чипі', () => {
        h.sheetQuery.data = withSheet({ attacks: [], bestToHit: null });
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="combat"
            />
        );

        expect(
            screen.getByText('characterProfile.combat.noAttacks')
        ).toBeTruthy();
        expect(
            screen.getByLabelText('characterProfile.hero.toHit')
        ).toHaveTextContent('—');
    });

    it('wfrp: блок атак і «Цілей за атаку» сховані', () => {
        h.sheetQuery.data = withSheet({ system: 'wfrp' });
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit={false} />
        );

        expect(screen.queryByRole('button', { name: /Довгий лук/ })).toBeNull();
        expect(
            screen.queryByText('characterProfile.combat.attacks')
        ).toBeNull();
        expect(
            screen.queryByText('characterProfile.combat.targets')
        ).toBeNull();
    });

    it('wfrp: вкладка «Інвентар» відкривається без 5e-секцій і показує підсумок екіпірування', async () => {
        h.sheetQuery.data = withSheet({
            system: 'wfrp',
            items: { ...sheetFixture.items, sets: [], attunement: undefined },
        });
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="items"
            />
        );

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        ).toHaveAttribute('data-state', 'active');
        expect(screen.queryByText(/characterProfile\.sets/)).toBeNull();
        expect(screen.queryByText(/inventory\.tab\.attunement/)).toBeNull();
        expect(await screen.findByTestId('wfrp-equipped-summary')).toBeTruthy();
    });

    it('wfrp: вкладки «Інвентар» і «Магія» є (5f, 5d-2); d20 має обидві', () => {
        h.sheetQuery.data = withSheet({ system: 'wfrp', spells: [] });
        renderWithConfirm(
            <CharacterProfile
                campaignId="c"
                characterId="ch"
                canEdit={false}
                initialTab="magic"
            />
        );

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.magic' })
        ).toBeTruthy();
        expect(screen.getByText('wfrpMagic.ui.sheet.empty')).toBeTruthy();
        expect(
            screen.queryByRole('button', {
                name: 'characterProfile.magic.book',
            })
        ).toBeNull();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        ).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.story' })
        ).toBeTruthy();

        cleanup();
        h.sheetQuery.data = sheetFixture;
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit={false} />
        );

        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.magic' })
        ).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.items' })
        ).toBeTruthy();
    });

    it('гравець не бачить «Редагувати», ДМ бачить', () => {
        const { unmount } = renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit={false} />
        );

        expect(
            screen.queryByRole('button', { name: 'common.actions.edit' })
        ).toBeNull();
        unmount();
        h.sheetQuery.data = withSheet({
            viewer: { isDM: true, isOwner: false },
        });
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit />
        );
        expect(
            screen.getByRole('button', { name: 'common.actions.edit' })
        ).toBeTruthy();
    });

    it('гравець, що відкрив сторінку ДМа для свого персонажа, не бачить «Редагувати»', () => {
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit />
        );

        expect(
            screen.queryByRole('button', { name: 'common.actions.edit' })
        ).toBeNull();
    });
});

describe('CharacterProfile — редагування ДМа', () => {
    beforeEach(() => {
        h.sheetQuery.data = withSheet({
            viewer: { isDM: true, isOwner: false },
        });
    });

    afterEach(cleanup);

    it('«Редагувати» монтує редактор лише після натискання; «Скасувати» повертає перегляд', async () => {
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit />
        );

        expect(h.editorMounts).toBe(0);
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.edit' })
        );
        expect(
            await screen.findByRole('tab', { name: 'common.tabs.basic' })
        ).toHaveAttribute('data-state', 'active');
        expect(h.editorMounts).toBeGreaterThan(0);
        expect(
            screen.getByRole('button', { name: 'common.actions.save' })
        ).toBeTruthy();
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.cancel' })
        );
        expect(
            await screen.findByRole('button', { name: 'common.actions.edit' })
        ).toBeTruthy();
    });

    it('«Магія» в редакторі показує книгу заклинань з листа', async () => {
        mockMatchMedia(false);
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit />
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.edit' })
        );
        fireEvent.mouseDown(
            await screen.findByRole('tab', {
                name: 'characterProfile.tabs.magic',
            })
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'characterProfile.magic.book' })
        );

        expect(screen.getByRole('dialog')).toHaveAccessibleName(
            'characterProfile.spellBook.title'
        );
        // list row + wide-screen detail preview
        expect(screen.getAllByText('Мітка мисливця')).toHaveLength(2);
    });

    it('wfrp: в редакторі є «Магія» і «Речі»', async () => {
        h.sheetQuery.data = withSheet({
            system: 'wfrp',
            viewer: { isDM: true, isOwner: false },
        });
        renderWithConfirm(
            <CharacterProfile campaignId="c" characterId="ch" canEdit />
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.edit' })
        );
        expect(
            await screen.findByRole('tab', { name: 'common.tabs.basic' })
        ).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.magic' })
        ).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.things' })
        ).toBeTruthy();
        expect(
            screen.getByRole('tab', { name: 'characterProfile.tabs.story' })
        ).toBeTruthy();
    });
});
