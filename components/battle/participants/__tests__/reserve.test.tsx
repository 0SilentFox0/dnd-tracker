// @vitest-environment happy-dom

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('@/components/hud/fonts', () => ({ hudFontClassName: '' }));

import '@/components/systems/registry';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ParticipantSide } from '@/lib/constants/battle';
import { BattleSceneContexts } from '@/lib/hooks/battle';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { renderWithConfirm } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene } from '@/types/api';

vi.unmock('next-intl');

afterEach(cleanup);

const b = createMockParticipant();

const gob = {
    ...b,
    basicInfo: {
        ...b.basicInfo,
        id: 'gob',
        name: 'Гоблін',
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
};

const imp = {
    ...gob,
    basicInfo: { ...gob.basicInfo, id: 'imp', name: 'Біс' },
    battleData: { ...gob.battleData, reserved: true },
};

function renderList(isDM: boolean) {
    const reveal = { mutate: vi.fn(), isPending: false };

    const updateParticipant = { mutate: vi.fn(), isPending: false };

    const battle = {
        initiativeOrder: [gob],
        pendingSummons: [imp],
        currentTurnIndex: 0,
        currentRound: 1,
        battleLog: [],
        knowledge: undefined,
        rules: DEFAULT_RULES,
    } as unknown as BattleScene;

    const value = {
        battle,
        viewer: { userId: 'u', isDM, readOnly: false, canSeeEnemyHp: false },
        turn: { current: gob },
        roster: { allies: [], enemies: [gob], reserve: isDM ? [imp] : [] },
        awaiting: null,
        effects: new Map(),
        select: vi.fn(),
        actions: { reveal, updateParticipant },
    } as unknown as BattleSceneValue;

    renderWithConfirm(
        <BattleSceneContexts
            value={
                Object.assign(
                    { actions: {}, intents: {} },
                    value
                ) as BattleSceneValue
            }
        >
            <TooltipProvider>
                <ParticipantList side={ParticipantSide.ENEMY} />
            </TooltipProvider>
        </BattleSceneContexts>
    );

    return { reveal, updateParticipant };
}

describe('резерв у списку учасників', () => {
    it('ДМ бачить напівпрозору картку і вводить учасника кнопкою з оком', () => {
        const { reveal } = renderList(true);

        fireEvent.click(
            screen.getByRole('button', { name: 'Ввести в бій: Біс' })
        );
        expect(reveal.mutate).toHaveBeenCalledWith({ participantIds: ['imp'] });
    });

    it('ДМ видаляє учасника з резерву після підтвердження', async () => {
        const { updateParticipant } = renderList(true);

        fireEvent.click(
            screen.getByRole('button', { name: 'Видалити з резерву: Біс' })
        );
        fireEvent.click(
            await screen.findByRole('button', { name: 'Видалити' })
        );

        await waitFor(() =>
            expect(updateParticipant.mutate).toHaveBeenCalledWith({
                participantId: 'imp',
                data: { removeFromBattle: true },
            })
        );
    });

    it('гравець резерву не бачить', () => {
        renderList(false);
        expect(screen.queryByText('Біс')).toBeNull();
    });
});
