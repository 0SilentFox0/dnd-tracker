// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CheckRollDialog } from '../CheckRollDialog';

import '@/lib/test/install-systems';
import { HudSlotTargetsContext } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { SceneSlotsContext } from '@/components/battle/scene/layout/SceneSlots';

const state = vi.hoisted(() => ({
    scene: undefined as unknown,
    mutate: vi.fn(),
    hidden: false,
    wide: true,
}));

vi.mock('@/components/ui/responsive-dialog', () => ({
    ResponsiveDialog: ({
        title,
        children,
        footer,
    }: {
        title: React.ReactNode;
        children: React.ReactNode;
        footer?: React.ReactNode;
    }) => (
        <div role="dialog">
            <h2>{title}</h2>
            {children}
            {footer}
        </div>
    ),
}));
vi.mock('@/lib/hooks/battle', async () => ({
    ...(await vi.importActual('@/lib/hooks/battle/turn/useCheckRoll')),
    useHudAllHidden: () => state.hidden,
}));
vi.mock('@/lib/hooks/common', async (original) => ({
    ...(await original<object>()),
    useMediaQuery: () => state.wide,
}));
vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    useBattleSceneData: () => state.scene,
    useBattleSceneActions: () => ({
        actions: { checkRoll: { mutate: state.mutate } },
    }),
    useBattleSceneStatus: () => ({ pending: new Set() }),
}));

const creature = (
    id: string,
    controlledBy: string,
    dice = '1d20',
    bonus = 2
) => ({
    basicInfo: { id, name: id, controlledBy },
    combatStats: { status: 'active', currentHp: 5 },
    battleData: {
        pendingChecks: [
            {
                id: `k-${id}`,
                abilityKey: 'a',
                dice,
                bonus,
                atLeast: 15,
                fallback: { name: 'Courage' },
            },
        ],
    },
});

const scene = (
    viewer: { isDM: boolean; userId: string },
    ...initiativeOrder: (Omit<ReturnType<typeof creature>, 'battleData'> & {
        battleData: { pendingChecks: object[] };
    })[]
) => ({ viewer, battle: { status: 'active', initiativeOrder } });

const PLAYER = { isDM: false, userId: 'u' };

const DM = { isDM: true, userId: 'dm-user' };

const press = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
    state.mutate.mockReset();
    state.hidden = false;
    state.wide = true;
});

afterEach(cleanup);

describe('CheckRollDialog', () => {
    it('sends the picked number', () => {
        state.scene = scene(PLAYER, creature('hero', 'u'));

        render(<CheckRollDialog />);
        press('17');

        expect(state.mutate).toHaveBeenCalledWith({
            rolls: [{ participantId: 'hero', checkId: 'k-hero', dice: [17] }],
        });
    });

    it('keeps the sign of a negative bonus in the window', () => {
        state.scene = scene(PLAYER, creature('hero', 'u', '1d20', -1));

        render(<CheckRollDialog />);

        expect(
            screen.getByText('battle.checkRoll.bonus {"bonus":"-1"}')
        ).toBeTruthy();
    });

    it('names the winning faces of a single die, none for two dice', () => {
        const one = creature('o', 'dm', '1d10', 2);

        one.battleData.pendingChecks[0].atLeast = 11;
        state.scene = scene(DM, one);
        render(<CheckRollDialog />);

        expect(
            screen.getByText('battle.checkRoll.lucky {"faces":"9, 10"}')
        ).toBeTruthy();

        cleanup();
        state.scene = scene(DM, creature('p', 'dm', '2d6', 2));
        render(<CheckRollDialog />);

        expect(screen.queryByText(/battle\.checkRoll\.lucky/)).toBeNull();
    });

    it('titles the check of a scale by the scale', () => {
        const roller = creature('o', 'dm');

        Object.assign(roller.battleData.pendingChecks[0], { scale: 'fear' });
        state.scene = {
            ...scene(DM, roller),
            battle: {
                status: 'active',
                initiativeOrder: [roller],
                rules: { scales: { list: [{ id: 'fear', name: 'Fear' }] } },
            },
        };
        render(<CheckRollDialog />);

        expect(
            screen.getByRole('heading', {
                name: 'battle.checkRoll.scaleTitle {"scale":"Fear"}',
            })
        ).toBeTruthy();
    });

    it.each([
        ['DM', DM, 'dm'],
        ['player', PLAYER, 'u'],
    ])(
        'names the scales in the formula, never their ids (%s)',
        (_, viewer, owner) => {
            const roller = creature('o', owner);

            Object.assign(roller.battleData.pendingChecks[0], {
                scale: 'fear',
                effectIndex: 0,
                fallback: {
                    name: 'Courage',
                    effects: [
                        {
                            bonus: {
                                formula:
                                    'scale_fear + floor(scale_fear_chance / 10)',
                            },
                        },
                    ],
                },
            });
            state.scene = {
                ...scene(viewer, roller),
                battle: {
                    status: 'active',
                    initiativeOrder: [roller],
                    rules: {
                        scales: { list: [{ id: 'fear', name: 'Fear' }] },
                    },
                },
            };
            render(<CheckRollDialog />);

            const dialog = screen.getByRole('dialog').textContent;

            expect(dialog).toContain(
                String.raw`Fear + floor(battle.checkRoll.chanceOf {\"name\":\"Fear\"}`
            );
            expect(dialog).not.toContain('scale_');
        }
    );

    it('the auto button asks the server to roll', () => {
        state.scene = scene(PLAYER, creature('hero', 'u'));

        render(<CheckRollDialog />);
        press('battle.checkRoll.auto');

        expect(state.mutate.mock.calls[0]?.[0].rolls[0].dice).toBe('auto');
    });

    it('takes several dice through fields and a confirm button', () => {
        state.scene = scene(PLAYER, creature('hero', 'u', '2d6'));

        render(<CheckRollDialog />);

        const [first, second] = screen.getAllByRole('textbox');

        fireEvent.change(first!, { target: { value: '3' } });
        fireEvent.change(second!, { target: { value: '5' } });
        press('battle.checkRoll.submit');

        expect(state.mutate.mock.calls[0]?.[0].rolls[0].dice).toEqual([3, 5]);
    });

    it('sends nothing without a click', () => {
        state.scene = scene(PLAYER, creature('hero', 'u'));

        render(<CheckRollDialog />);

        expect(state.mutate).not.toHaveBeenCalled();
    });

    it('"all of mine" skips the rolls of players', () => {
        state.scene = scene(
            DM,
            creature('orc', 'dm'),
            creature('hero', 'u'),
            creature('wolf', 'dm')
        );

        render(<CheckRollDialog />);
        press('battle.checkRoll.autoAll');

        expect(
            state.mutate.mock.calls[0]?.[0].rolls.map(
                (r: { participantId: string }) => r.participantId
            )
        ).toEqual(['orc', 'wolf']);
    });

    it('shows a banner and no window to a viewer without the right', () => {
        state.scene = scene(PLAYER, creature('orc', 'dm'));

        render(<CheckRollDialog />);

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByRole('status').textContent).toContain(
            'battle.checkRoll.waiting'
        );
    });

    it('folds into the banner and opens again', () => {
        state.scene = scene(PLAYER, creature('hero', 'u'));

        render(<CheckRollDialog />);
        press('battle.checkRoll.collapse');

        expect(screen.queryByRole('dialog')).toBeNull();

        press('battle.checkRoll.expand');

        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('does not pop up for the DM over a roll a player is making', () => {
        state.scene = scene(DM, creature('hero', 'u'));

        render(<CheckRollDialog />);

        expect(screen.queryByRole('dialog')).toBeNull();

        press('battle.checkRoll.expand');

        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('puts the folded roll and the waiting line into the dock flow', () => {
        const dock = document.body.appendChild(document.createElement('div'));

        state.scene = scene(
            PLAYER,
            creature('hero', 'u'),
            creature('orc', 'dm')
        );

        render(
            <SceneSlotsContext value={{ dock }}>
                <CheckRollDialog />
            </SceneSlotsContext>
        );

        expect(dock.querySelector('button')).toBeNull();

        press('battle.checkRoll.collapse');

        const bar = dock.querySelector('[data-check-bar]');

        expect(bar?.getAttribute('data-float-bar')).toBe('dock');
        expect(bar?.querySelector('button')?.textContent).toBe(
            'battle.checkRoll.expand'
        );
        expect(bar?.querySelector('[role="status"]')).toBeTruthy();

        dock.remove();
    });

    it.each([
        ['desktop', true, false],
        ['phone', false, true],
    ])('with the HUD hidden on %s', (_, wide, inDock) => {
        const dock = document.body.appendChild(document.createElement('div'));

        state.hidden = true;
        state.wide = wide;
        state.scene = scene(PLAYER, creature('hero', 'u'));

        render(
            <SceneSlotsContext value={{ dock }}>
                <CheckRollDialog />
            </SceneSlotsContext>
        );
        press('battle.checkRoll.collapse');

        const bar = document.querySelector('[data-check-bar]');

        expect(dock.contains(bar)).toBe(inDock);

        press('battle.checkRoll.expand');

        expect(screen.getByRole('dialog')).toBeTruthy();

        dock.remove();
    });

    it('stays in the grid host while the HUD is hidden', () => {
        const host = document.body.appendChild(document.createElement('div'));

        state.hidden = true;
        state.scene = scene(PLAYER, creature('hero', 'u'));

        render(
            <HudSlotTargetsContext value={{ check: host }}>
                <SceneSlotsContext value={{ dock: host }}>
                    <CheckRollDialog />
                </SceneSlotsContext>
            </HudSlotTargetsContext>
        );
        press('battle.checkRoll.collapse');

        const bars = document.querySelectorAll('[data-check-bar]');

        expect(bars).toHaveLength(1);
        expect(host.contains(bars[0]!)).toBe(true);
        expect(bars[0]!.className).not.toContain('absolute');

        host.remove();
    });

    it('leaves no bar marker when there is nothing to show', () => {
        state.scene = scene(PLAYER);

        render(<CheckRollDialog />);

        expect(document.querySelector('[data-check-bar]')).toBeNull();
    });

    const withStrike = (targetId: string) => {
        const orc = creature('orc', 'dm');

        return {
            ...orc,
            battleData: {
                pendingChecks: [
                    {
                        kind: 'strike',
                        id: 's1',
                        ownerId: 'orc',
                        abilityKey: 'a',
                        ability: {
                            key: 'a',
                            name: 'counterBlow',
                            label: {
                                message:
                                    'rules.readyMechanics.counterBlow.name',
                            },
                        },
                        targetId,
                        attackKind: 'melee',
                    },
                ],
            },
        };
    };

    it('shows a player only the wait for the strike of a monster', () => {
        // the redacted form: no target
        state.scene = scene(PLAYER, withStrike(''));

        render(<CheckRollDialog />);

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.body.textContent).toContain('battle.checkRoll.waiting');
        expect(document.body.textContent).not.toContain('counterBlow');
    });

    it('asks the server to roll a strike, titled by the label', () => {
        const dm = scene(DM, withStrike('hero'));

        state.scene = {
            ...dm,
            battle: { ...dm.battle, rules: { system: { key: 'dnd5e' } } },
        };

        render(<CheckRollDialog />);

        expect(screen.getByRole('heading').textContent).toContain(
            'rules.readyMechanics.counterBlow.name'
        );

        press('battle.checkRoll.auto');

        expect(state.mutate.mock.calls[0]?.[0].rolls[0].dice).toBe('auto');
    });
});
