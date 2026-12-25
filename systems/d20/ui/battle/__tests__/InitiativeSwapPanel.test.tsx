// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InitiativeSwapPanel } from '../InitiativeSwapPanel';
import { InitiativeSwapPrompt } from '../InitiativeSwapPrompt';

import '@/components/ui/__tests__/match-media';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    markSwapUsed,
    withSwapRequests,
} from '@/systems/d20/rules/initiative/swap-state';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

const mutate = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/battle', () => ({
    useBattleSceneData: vi.fn(),
    useBattleSceneActions: vi.fn(),
    useBattleSceneStatus: vi.fn(() => ({ systemAction: null })),
    isSystemActionPending: (
        status: { systemAction: string | null },
        action: string
    ) => status.systemAction === action,
}));

const alert = resolved({
    trigger: { event: 'passive' },
    effects: [{ kind: 'flag', flag: 'initiativeSwap' }],
} as never);

const member = (
    id: string,
    name: string,
    controlledBy: string,
    withAlert = false
): BattleParticipant => {
    const p = makeParticipant({ id, abilities: withAlert ? [alert] : [] });

    return { ...p, basicInfo: { ...p.basicInfo, name, controlledBy } };
};

const scene = (over: {
    order?: BattleParticipant[];
    round?: number;
    userId?: string;
    isDM?: boolean;
    dmUserIds?: string[];
    system?: ReturnType<typeof withSwapRequests>;
}) => {
    const order = over.order ?? [
        member('a', 'Ельф', 'u-a', true),
        member('b', 'Гном', 'u-b'),
        member('c', 'Орк', 'u-c'),
    ];

    vi.mocked(useBattleSceneData).mockReturnValue({
        battle: {
            initiativeOrder: order,
            currentRound: over.round ?? 1,
            currentTurnIndex: 0,
            system: over.system,
        },
        viewer: {
            userId: over.userId ?? 'u-a',
            isDM: over.isDM ?? false,
            dmUserIds: over.dmUserIds,
        },
    } as never);
    vi.mocked(useBattleSceneActions).mockReturnValue({
        actions: { system: { mutate } },
    } as never);

    return order[0];
};

describe('InitiativeSwapPanel', () => {
    beforeEach(() => mutate.mockReset());
    afterEach(cleanup);

    it('is visible in round 1 to the owner of a hero with the flag', () => {
        render(<InitiativeSwapPanel hero={scene({})} />);
        expect(screen.getByText('Обмін ініціативою')).toBeInTheDocument();
    });

    it('is hidden in round 2', () => {
        render(<InitiativeSwapPanel hero={scene({ round: 2 })} />);
        expect(screen.queryByText('Обмін ініціативою')).toBeNull();
    });

    it('is hidden for a viewer who does not control the hero', () => {
        render(<InitiativeSwapPanel hero={scene({ userId: 'u-b' })} />);
        expect(screen.queryByText('Обмін ініціативою')).toBeNull();
    });

    it('is hidden after the swap was used', () => {
        const [a, ...rest] = [
            member('a', 'Ельф', 'u-a', true),
            member('b', 'Гном', 'u-b'),
            member('c', 'Орк', 'u-c'),
        ];

        render(<InitiativeSwapPanel hero={scene({ order: [markSwapUsed(a), ...rest] })} />);
        expect(screen.queryByText('Обмін ініціативою')).toBeNull();
    });

    it('does not offer incapacitated allies and hides when nobody is left', () => {
        const dead = member('b', 'Гном', 'u-b');

        const order = [
            member('a', 'Ельф', 'u-a', true),
            {
                ...dead,
                combatStats: { ...dead.combatStats, status: 'dead' as never, currentHp: 0 },
            },
        ];

        render(<InitiativeSwapPanel hero={scene({ order })} />);
        expect(screen.queryByText('Обмін ініціативою')).toBeNull();
    });

    it('shows a waiting line once a request is out', () => {
        render(<InitiativeSwapPanel hero={scene({ system: withSwapRequests(undefined, [{ actorId: 'a', allyId: 'b' }]) })} />);
        expect(screen.getByText(/Очікуємо відповіді від Гном/)).toBeInTheDocument();
    });
});

describe('InitiativeSwapPrompt', () => {
    beforeEach(() => mutate.mockReset());
    afterEach(cleanup);

    const request = withSwapRequests(undefined, [{ actorId: 'a', allyId: 'b' }]);

    it('shows the ally controller a prompt and sends accept / decline', () => {
        scene({ userId: 'u-b', system: request });
        render(<InitiativeSwapPrompt />);
        expect(screen.getByText(/Ельф пропонує/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Обмінятися' }));
        expect(mutate).toHaveBeenLastCalledWith({
            action: 'initiative-swap-respond',
            body: { actorId: 'a', allyId: 'b', accept: true },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Відхилити' }));
        expect(mutate).toHaveBeenLastCalledWith({
            action: 'initiative-swap-respond',
            body: { actorId: 'a', allyId: 'b', accept: false },
        });
    });

    it('an answer on its way disables both buttons, so a second press sends nothing', () => {
        scene({ userId: 'u-b', system: request });

        const { rerender } = render(<InitiativeSwapPrompt />);

        fireEvent.click(screen.getByRole('button', { name: 'Обмінятися' }));

        vi.mocked(useBattleSceneStatus).mockReturnValueOnce({
            systemAction: 'initiative-swap-respond',
        } as never);
        rerender(<InitiativeSwapPrompt />);

        for (const name of ['Обмінятися', 'Відхилити']) {
            const button = screen.getByRole('button', { name });

            expect(button).toBeDisabled();
            fireEvent.click(button);
        }

        expect(mutate).toHaveBeenCalledTimes(1);
    });

    it('stays hidden for the requester, other players and a lapsed round', () => {
        scene({ userId: 'u-a', system: request });
        render(<InitiativeSwapPrompt />);
        expect(screen.queryByText(/пропонує/)).toBeNull();
        cleanup();
        scene({ userId: 'u-c', system: request });
        render(<InitiativeSwapPrompt />);
        expect(screen.queryByText(/пропонує/)).toBeNull();
        cleanup();
        scene({ userId: 'u-b', round: 2, system: request });
        render(<InitiativeSwapPrompt />);
        expect(screen.queryByText(/пропонує/)).toBeNull();
    });

    it('the DM gets no blocking prompt for a player-controlled ally', () => {
        scene({ userId: 'dm', isDM: true, system: request });
        render(<InitiativeSwapPrompt />);
        expect(screen.queryByText(/пропонує/)).toBeNull();
    });

    it.each([
        ['a unit', 'dm'],
        ['a hero of another DM', 'co-dm'],
    ])('the DM answers for %s among the allies', (_name, owner) => {
        const order = [
            member('a', 'Ельф', 'u-a', true),
            member('b', 'Гном', owner),
            member('c', 'Орк', 'u-c'),
        ];

        scene({
            order,
            userId: 'dm-user',
            isDM: true,
            dmUserIds: ['dm-user', 'co-dm'],
            system: request,
        });
        render(<InitiativeSwapPrompt />);
        expect(screen.getByText(/пропонує/)).toBeInTheDocument();
    });
});
