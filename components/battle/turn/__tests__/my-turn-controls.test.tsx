// @vitest-environment happy-dom

import { createElement, lazy, Suspense } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

enableRealIntl();

const rules = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

const turnState = vi.hoisted(() => ({
    phase: 'acting',
    turnStart: false,
    mapAim: null as object | null,
    mapPick: null as object | null,
}));

const hotkeys = vi.hoisted(() => ({
    enabled: undefined as boolean | undefined,
}));

const quick = vi.hoisted(() => ({ open: false }));

vi.mock('next/dynamic', () => ({
    default: (loader: () => Promise<React.ComponentType<object>>) => {
        const Lazy = lazy(() => loader().then((c) => ({ default: c })));

        return (props: object) =>
            createElement(
                Suspense,
                { fallback: null },
                createElement(Lazy as React.ComponentType<object>, props)
            );
    },
}));

vi.mock('@/lib/hooks/battle-interface', () => ({
    useUiLayout: () => ({ version: 0, layout: null }),
}));
vi.mock('@/components/battle/wizards/AttackWizard', () => ({
    AttackWizard: () => null,
}));
vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemBattleUi: () => ({
        ...(rules.current.tested
            ? {
                  ChannelDialog: () => <div data-testid="channel-dialog" />,
                  ChannelLabel: () => <>Скерування</>,
              }
            : {}),
        ...(turnState.turnStart
            ? {
                  turnStart: {
                      Panel: () => <div data-testid="turn-start-panel" />,
                      Label: () => <>Мітка</>,
                  },
              }
            : {}),
    }),
}));
vi.mock('@/components/battle/wizards/SpellBook', () => ({
    SpellBook: () => null,
}));
vi.mock('@/components/battle/turn/CoreActionsDialog', () => ({
    CoreActionsDialog: () => null,
}));
vi.mock('@/components/battle/wizards/BonusActionPicker', () => ({
    BonusActionPicker: ({ trigger }: { trigger?: string }) => (
        <div data-testid={`picker-${trigger ?? 'bonus'}`} />
    ),
}));
vi.mock('@/components/battle/wizards/AuraZonePicker', () => ({
    AuraZonePicker: () => null,
}));
vi.mock('@/components/battle/modes', () => ({ modeUiOf: () => undefined }));
vi.mock('@/lib/utils/battle/attack/secondary-attack', () => ({
    canSecondaryAttack: () => true,
}));
vi.mock('@/lib/utils/battle/view', async (orig) => ({
    ...(await orig<object>()),
    usableAbilities: () => [],
    reactionAvailable: () => true,
}));
vi.mock('@/lib/hooks/battle/turn/useActionHotkeys', () => ({
    useActionHotkeys: (args: { enabled: boolean }) => {
        hotkeys.enabled = args.enabled;
    },
}));
vi.mock('@/lib/hooks/battle/scene/useBattleRules', () => ({
    useBattleRules: () => rules.current,
}));
vi.mock('@/lib/hooks/battle/turn/useAutoEndTurnSetting', () => ({
    useAutoEndTurnSetting: () => ({ autoEnd: true, setAutoEnd: vi.fn() }),
}));
vi.mock('@/lib/hooks/battle/attack/useQuickAttack', () => ({
    useQuickAttack: () => ({
        open: quick.open,
        begin: vi.fn(),
        view: { target: null, targets: [], weapons: [], status: 'idle' },
        actions: { close: vi.fn() },
    }),
}));
vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    ...((fn) => ({
        useBattleSceneData: fn,
        useBattleSceneActions: fn,
        useBattleSceneStatus: fn,
        useBattleSceneChrome: fn,
        useBattleSceneIntents: fn,
    }))(() => ({
        anyPending: false,
        roster: { hero: null },
        battle: {
            initiativeOrder: [],
            currentRound: 1,
            currentTurnIndex: 0,
            rules: {
                ...DEFAULT_RULES,
                actions: { ...DEFAULT_RULES.actions, enabled: false },
            },
            map: null,
        },
        intents: {
            attack: null,
            clearAttack: vi.fn(),
            spellBook: null,
            clearSpellBook: vi.fn(),
            mapAim: turnState.mapAim,
            mapPick: turnState.mapPick,
            setAttackReady: vi.fn(),
        },
    })),
}));
vi.mock('@/lib/hooks/battle/spells/useSpellBook', () => ({
    useBonusSpells: () => ({}),
    useSpellBook: () => ({
        state: { step: 'closed' },
        actions: { open: vi.fn(), close: vi.fn() },
    }),
}));
vi.mock('@/lib/hooks/battle/spells/useBattleSpellLibrary', () => ({
    useKnownSpells: () => [],
}));
vi.mock('@/lib/hooks/battle/scene/useAuraZones', () => ({
    useAuraZones: () => null,
}));
vi.mock('@/lib/hooks/battle/attack/useAttackWizard', () => ({
    useAttackWizard: () => ({
        state: { step: 'closed' },
        actions: { open: vi.fn(), close: vi.fn() },
    }),
}));
vi.mock('@/lib/hooks/battle/turn/usePlayerTurn', () => ({
    usePlayerTurn: () => ({
        phase: turnState.phase,
        restrictions: [],
        gate: { resolve: vi.fn(), skipTurn: vi.fn() },
        status: {
            actionUsed: false,
            attackLeft: true,
            bonusAvailable: true,
            skipped: false,
        },
        strikeAndReturn: { available: false, run: vi.fn() },
        actions: { endTurn: vi.fn(), afterAction: vi.fn() },
    }),
}));

import { SceneSlotsContext } from '@/components/battle/scene/layout/SceneSlots';
import { MyTurnControls } from '@/components/battle/turn/MyTurnControls';
import type { BattleParticipant } from '@/types/battle';

const hero = {
    basicInfo: { id: 'h1' },
    spellcasting: { spellSlots: { 1: { current: 1 } }, knownSpells: ['x'] },
} as unknown as BattleParticipant;

describe('MyTurnControls: gating за прапорцями правил', () => {
    afterEach(() => {
        cleanup();
        turnState.phase = 'acting';
        turnState.turnStart = false;
        turnState.mapAim = null;
        turnState.mapPick = null;
        hotkeys.enabled = undefined;
        quick.open = false;
    });

    it('у фазі gate панель старту ходу береться зі слота; без слота її немає', () => {
        rules.current = {
            actionEconomy: { bonusAction: true, reaction: true },
            spells: true,
        };
        turnState.phase = 'gate';
        turnState.turnStart = true;
        render(<MyTurnControls hero={hero} />);
        expect(screen.getByTestId('turn-start-panel')).toBeInTheDocument();
        cleanup();

        turnState.turnStart = false;
        render(<MyTurnControls hero={hero} />);
        expect(
            screen.queryByTestId('turn-start-panel')
        ).not.toBeInTheDocument();
    });

    it('wfrp ховає магію, бонусну плитку та бонусний пікер', async () => {
        rules.current = {
            actionEconomy: { bonusAction: false, reaction: false },
            spells: false,
        };
        render(<MyTurnControls hero={hero} />);
        expect(
            screen.getByRole('button', { name: /Атака/ })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /Магія/ })
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /Бонус/ })
        ).not.toBeInTheDocument();
        expect(await screen.findByTestId('picker-action')).toBeInTheDocument();
        expect(screen.queryByTestId('picker-bonus')).not.toBeInTheDocument();
    });

    it('d20 показує магію, бонусну плитку та бонусний пікер', async () => {
        rules.current = {
            actionEconomy: { bonusAction: true, reaction: true },
            spells: true,
        };
        render(<MyTurnControls hero={hero} />);
        expect(
            screen.getByRole('button', { name: /Магія/ })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /Бонус/ })
        ).toBeInTheDocument();
        expect(await screen.findByTestId('picker-bonus')).toBeInTheDocument();
    });

    it('wfrp показує плитку Скерування, d20 — ні', async () => {
        rules.current = {
            actionEconomy: { bonusAction: false, reaction: false },
            spells: true,
            tested: true,
        };
        render(<MyTurnControls hero={hero} />);
        expect(
            screen.getByRole('button', { name: /Скерування/ })
        ).toBeInTheDocument();
        expect(await screen.findByTestId('channel-dialog')).toBeInTheDocument();
        cleanup();

        rules.current = {
            actionEconomy: { bonusAction: true, reaction: true },
            spells: true,
            tested: false,
        };
        render(<MyTurnControls hero={hero} />);
        expect(
            screen.queryByRole('button', { name: /Скерування/ })
        ).not.toBeInTheDocument();
        expect(screen.queryByTestId('channel-dialog')).not.toBeInTheDocument();
    });

    it('hides the Channel tile for a wfrp hero without spells', () => {
        rules.current = {
            actionEconomy: { bonusAction: false, reaction: false },
            spells: true,
            tested: true,
        };

        const mundane = {
            basicInfo: { id: 'h2' },
            spellcasting: { spellSlots: {}, knownSpells: [] },
        } as unknown as BattleParticipant;

        render(<MyTurnControls hero={mundane} />);
        expect(
            screen.queryByRole('button', { name: /Скерування/ })
        ).not.toBeInTheDocument();
    });

    it('hides the Channel tile for a wfrp unit that only has universal slots', () => {
        rules.current = {
            actionEconomy: { bonusAction: false, reaction: false },
            spells: true,
            tested: true,
        };

        const unit = {
            basicInfo: { id: 'u1' },
            spellcasting: {
                spellSlots: { universal: { current: 3 } },
                knownSpells: [],
            },
        } as unknown as BattleParticipant;

        render(<MyTurnControls hero={unit} />);
        expect(
            screen.queryByRole('button', { name: /Скерування/ })
        ).not.toBeInTheDocument();
    });

    it('hotkeys are enabled only while the actions panel is open and no map aim or pick is active', () => {
        rules.current = {
            actionEconomy: { bonusAction: true, reaction: true },
            spells: true,
        };

        const open = () => {
            const dock = document.body.appendChild(
                document.createElement('div')
            );

            const view = render(
                <SceneSlotsContext value={{ dock }}>
                    <MyTurnControls hero={hero} dock />
                </SceneSlotsContext>
            );

            fireEvent.click(screen.getByRole('button', { name: 'Дія' }));

            return view;
        };

        open().unmount();

        expect(hotkeys.enabled).toBe(true);

        cleanup();
        turnState.mapAim = {};
        open();

        expect(hotkeys.enabled).toBe(false);
    });

    it('the quick attack card stands above the action dock', () => {
        rules.current = {
            actionEconomy: { bonusAction: true, reaction: true },
            spells: true,
        };

        const dock = document.body.appendChild(document.createElement('div'));

        const controls = () => (
            <SceneSlotsContext value={{ dock }}>
                <MyTurnControls hero={hero} dock />
            </SceneSlotsContext>
        );

        const { rerender } = render(controls());

        quick.open = true;
        rerender(controls());

        expect(
            [...dock.querySelectorAll('[data-quick-attack], .hud-dock')].map(
                (el) => el.matches('.hud-dock')
            )
        ).toEqual([false, true]);
    });
});
