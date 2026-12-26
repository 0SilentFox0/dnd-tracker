// @vitest-environment happy-dom

import { type ReactNode, useEffect, useState } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useMediaQuery: () => true,
    useIsMobile: () => false,
}));

import { TokenBubble } from '../TokenBubble';

import '@/components/systems/registry';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
    CombatStatus,
    type CombatStatusType,
    ParticipantSide,
} from '@/lib/constants/battle';
import { BattleSceneContexts } from '@/lib/hooks/battle';
import { withSceneDefaults } from '@/lib/hooks/battle/__tests__/scene-defaults';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { buildDisplayEffects } from '@/lib/utils/battle/view';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene } from '@/types/api';

enableRealIntl();

const mk = (
    id: string,
    side: ParticipantSide,
    status: CombatStatusType = CombatStatus.ACTIVE
) => {
    const b = createMockParticipant();

    return {
        ...b,
        basicInfo: { ...b.basicInfo, id, name: id, side, controlledBy: 'x' },
        combatStats: {
            ...b.combatStats,
            currentHp: 40,
            maxHp: 50,
            status,
        },
    };
};

function setup(
    opts: {
        selectedId?: string | null;
        mapAim?: unknown;
        enemyStatus?: CombatStatusType;
        isDM?: boolean;
    } = {}
) {
    const select = vi.fn();

    const ally = mk('hero', ParticipantSide.ALLY);

    const enemy = mk('orc', ParticipantSide.ENEMY, opts.enemyStatus);

    const order = [ally, enemy];

    const value = {
        battle: {
            initiativeOrder: order,
            currentTurnIndex: 0,
            currentRound: 1,
            battleLog: [],
            rules: DEFAULT_RULES,
        } as unknown as BattleScene,
        viewer: {
            userId: 'u',
            isDM: opts.isDM ?? false,
            readOnly: false,
            canSeeEnemyHp: false,
        },
        effects: buildDisplayEffects(order),
        roster: { hero: ally },
        selectedId: opts.selectedId === undefined ? 'orc' : opts.selectedId,
        select,
        intents: { mapAim: opts.mapAim ?? null, mapPick: null },
    } as unknown as BattleSceneValue;

    const Wrapper = ({
        children,
        value: scene = value,
    }: {
        children: ReactNode;
        value?: BattleSceneValue;
    }) => (
        <TooltipProvider>
            <BattleSceneContexts value={withSceneDefaults(scene)}>
                {children}
            </BattleSceneContexts>
        </TooltipProvider>
    );

    return { select, value, Wrapper };
}

afterEach(cleanup);

describe('TokenBubble', () => {
    it('stays closed while a map aim is active despite selectedId', () => {
        const { Wrapper } = setup({ mapAim: { kind: 'attack' } });

        render(<TokenBubble />, { wrapper: Wrapper });

        expect(screen.queryByRole('dialog')).toBeNull();

        expect(document.querySelector('[data-token-bubble]')).toBeNull();
    });

    it('Escape clears the selection', () => {
        const { Wrapper, select } = setup();

        render(<TokenBubble />, { wrapper: Wrapper });

        fireEvent.keyDown(document.body, { key: 'Escape' });

        expect(select).toHaveBeenCalledWith(null);
    });

    it('a player never sees exact enemy HP', () => {
        const { Wrapper } = setup();

        render(<TokenBubble />, { wrapper: Wrapper });

        expect(document.body.textContent).not.toMatch(/40\s*\/\s*50/);
    });

    it('a player loses the selection when the token leaves their sight, not a dialog about it', async () => {
        const token = document.body.appendChild(document.createElement('div'));

        token.setAttribute('data-map-hud', 'orc');

        const { Wrapper, select } = setup();

        render(<TokenBubble />, { wrapper: Wrapper });

        await waitFor(() =>
            expect(document.querySelector('[data-token-bubble]')).toBeTruthy()
        );

        token.remove();

        await waitFor(() => expect(select).toHaveBeenCalledWith(null));
    });

    it('a token that left sight and came back opens on the first click', async () => {
        const token = document.body.appendChild(document.createElement('div'));

        token.setAttribute('data-map-hud', 'orc');

        const { Wrapper: Scene, value } = setup();

        const selection: {
            id: string | null;
            pick: (id: string | null) => void;
        } = { id: 'orc', pick: () => {} };

        const Wrapper = ({ children }: { children: ReactNode }) => {
            const [selectedId, setSelectedId] = useState<string | null>('orc');

            useEffect(() => {
                Object.assign(selection, {
                    id: selectedId,
                    pick: setSelectedId,
                });
            }, [selectedId]);

            return (
                <Scene value={{ ...value, selectedId, select: setSelectedId }}>
                    {children}
                </Scene>
            );
        };

        const bubble = () => document.querySelector('[data-token-bubble]');

        render(<TokenBubble />, { wrapper: Wrapper });

        await waitFor(() => expect(bubble()).toBeTruthy());

        token.remove();

        await waitFor(() => expect(selection.id).toBeNull());

        // picked in the initiative track while still unseen: a dialog, as for any unseen token
        act(() => selection.pick('orc'));

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeTruthy());

        expect(selection.id).toBe('orc');

        act(() => selection.pick(null));

        // the closed dialog gives focus back on a timeout, which would dismiss the next popover
        await act(() => new Promise((done) => setTimeout(done)));

        document.body.appendChild(token);

        act(() => selection.pick('orc'));

        await waitFor(() => expect(bubble()).toBeTruthy());

        expect(selection.id).toBe('orc');

        token.remove();
    });

    it('a fallen token closes the bubble', () => {
        const { Wrapper, select } = setup({ enemyStatus: CombatStatus.DEAD });

        render(<TokenBubble />, { wrapper: Wrapper });

        expect(screen.queryByRole('dialog')).toBeNull();

        expect(select).toHaveBeenCalledWith(null);
    });
});
