// @vitest-environment happy-dom

import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ParticipantActions } from '../ParticipantActions';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { ParticipantSourceType } from '@/lib/constants/battle';
import type { DmParticipantActions } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { DmToolId, DmToolsMode } from '@/lib/utils/battle/dm-tools';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

afterEach(cleanup);

function setup({
    mode = 'advanced',
    inUse = [],
    layout = 'row',
    participant: custom,
    handlers: over = {},
    isDM = true,
}: {
    mode?: DmToolsMode;
    inUse?: DmToolId[];
    layout?: 'row' | 'popover';
    participant?: BattleParticipant;
    handlers?: Partial<DmParticipantActions>;
    isDM?: boolean;
} = {}) {
    const participant = custom ?? makeParticipant({ id: 'gob', side: 'enemy' });

    participant.basicInfo.sourceType = ParticipantSourceType.UNIT;

    const handlers = {
        onSetHp: vi.fn(),
        onSetScale: vi.fn(),
        onTakeControl: vi.fn(),
        onRemove: vi.fn(),
        onToReserve: vi.fn(),
        onKill: vi.fn(),
        onSystemState: vi.fn(),
        onDone: vi.fn(),
        ...over,
    } as unknown as DmParticipantActions;

    const { wrapper } = fakeScene({ isDM });

    render(
        <ParticipantActions
            participant={participant}
            handlers={handlers}
            mode={mode}
            inUse={new Set(inUse)}
            layout={layout}
        />,
        { wrapper }
    );

    return { handlers, participant };
}

describe('ParticipantActions confirms', () => {
    it.each([
        ['Видалити', 'onRemove'],
        ['Вбити', 'onKill'],
        ['У резерв', 'onToReserve'],
    ] as const)(
        '%s asks first and keeps the drawer open',
        async (name, handler) => {
            const { handlers, participant } = setup();

            fireEvent.click(screen.getByRole('button', { name }));

            await waitFor(() =>
                expect(handlers[handler]).toHaveBeenCalledWith(participant)
            );
            expect(handlers.onDone).not.toHaveBeenCalled();
        }
    );
});

describe('ParticipantActions mode', () => {
    it('simple mode hides control and reserve, advanced shows them', () => {
        setup({ mode: 'simple' });

        expect(screen.queryByRole('button', { name: 'Керувати' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'У резерв' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Вбити' })).toBeTruthy();

        cleanup();
        setup({ mode: 'advanced' });

        expect(screen.getByRole('button', { name: 'Керувати' })).toBeTruthy();
    });

    it('control in use stays visible in simple mode and toggles control', () => {
        const { handlers, participant } = setup({
            mode: 'simple',
            inUse: ['pControl'],
        });

        fireEvent.click(screen.getByRole('button', { name: 'Керувати' }));

        expect(handlers.onTakeControl).toHaveBeenCalledWith(participant);
    });

    it('lair icon only when the participant has a lair', () => {
        setup();

        expect(screen.queryByRole('button', { name: 'Лігво' })).toBeNull();
    });

    it('legendary icon only for participants with legendary actions', () => {
        setup({ handlers: { onToolDialog: vi.fn() } });

        expect(screen.queryByRole('button', { name: 'Легендарна' })).toBeNull();
    });

    it('a tile with a window of its own asks the panel to open it', () => {
        const dragon = makeParticipant({ id: 'dragon', side: 'enemy' });

        dragon.battleData.legendary = {
            actions: 3,
            actionsLeft: 2,
            resistLeft: 1,
        };

        const onToolDialog = vi.fn();

        const { participant } = setup({
            participant: dragon,
            handlers: { onToolDialog },
        });

        fireEvent.click(screen.getByRole('button', { name: 'Легендарна' }));

        expect(onToolDialog).toHaveBeenCalledExactlyOnceWith(
            participant,
            'pLegendary'
        );
        expect(screen.getByTestId('legendary-badge')).toHaveTextContent(
            'Леґ. дії 2/3 · Леґ. опір 1'
        );
    });
});

describe('ParticipantActions HP', () => {
    it('row: HP toggle opens the inline editor, clamps to maxHp and applies', () => {
        const { handlers, participant } = setup({
            participant: makeParticipant({ id: 'hurt', hp: 5, maxHp: 20 }),
        });

        fireEvent.click(screen.getByRole('button', { name: 'HP' }));

        const field = screen.getByRole('textbox', { name: 'HP' });

        fireEvent.change(field, { target: { value: '999' } });
        fireEvent.blur(field);
        fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }));

        expect(handlers.onSetHp).toHaveBeenCalledWith(
            participant,
            participant.combatStats.maxHp
        );
    });

    it('popover: editor is always visible and steppers never go below 0', () => {
        const { handlers, participant } = setup({
            layout: 'popover',
            participant: makeParticipant({ id: 'low', hp: 0 }),
        });

        fireEvent.click(screen.getByRole('button', { name: 'Менше HP' }));
        fireEvent.click(screen.getByRole('button', { name: 'Більше HP' }));
        fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }));

        expect(handlers.onSetHp).toHaveBeenCalledWith(participant, 1);
    });
});

describe('ParticipantActions row summary', () => {
    const scaled = (hp?: number, damage?: number) => {
        const participant = makeParticipant({ id: 'gob', side: 'enemy' });

        participant.battleData.hpMultiplier = hp;
        participant.battleData.damageMultiplier = damage;

        return participant;
    };

    it.each([
        [1.5, 0.8, '×1.5 HP · ×0.8 шкода'],
        [1.5, 1, '×1.5 HP'],
        [undefined, 0.8, '×0.8 шкода'],
    ])('scale of hp %s and damage %s reads %s', (hp, damage, line) => {
        setup({ participant: scaled(hp, damage) });

        expect(screen.getByTestId('balance-scale')).toHaveTextContent(line);
    });

    it('an unscaled participant has no scale line, a popover has no summary', () => {
        setup({ participant: scaled(1, 1) });

        expect(screen.queryByTestId('balance-scale')).toBeNull();

        cleanup();
        setup({ participant: scaled(1.5), layout: 'popover' });

        expect(screen.queryByTestId('balance-scale')).toBeNull();
        expect(screen.queryByRole('button', { name: 'HP' })).toBeNull();
    });

    it('the owner of a unit is shown in a row with the control tile', () => {
        const unitControl = {
            isAssignable: () => true,
            valueOf: () => 'dm',
            options: [{ value: 'dm', label: 'Майстер' }],
            assign: vi.fn(),
        } as unknown as DmParticipantActions['unitControl'];

        setup({ handlers: { unitControl } });

        expect(screen.getByText('Керує:')).toHaveTextContent('Майстер');

        cleanup();
        setup({ mode: 'simple', handlers: { unitControl } });

        expect(screen.queryByText('Керує:')).toBeNull();
    });
});

describe('ParticipantActions scales', () => {
    const scared = () => {
        const p = makeParticipant({ id: 'gob', side: 'enemy' });

        p.battleData.scales = { fear: { value: 1, min: -3, max: 3 } };

        return p;
    };

    it('the DM steps a scale and sends it on confirm', () => {
        const { handlers, participant } = setup({
            layout: 'popover',
            participant: scared(),
        });

        const press = (name: string) =>
            fireEvent.click(screen.getByRole('button', { name }));

        press('Збільшити: Шкалу видалено');
        expect(handlers.onSetScale).not.toHaveBeenCalled();

        press('Застосувати: Шкалу видалено');
        expect(handlers.onSetScale).toHaveBeenCalledWith(
            participant,
            'fear',
            2
        );
    });

    it('a player gets no control', () => {
        setup({ layout: 'popover', participant: scared(), isDM: false });

        expect(screen.queryByRole('group', { name: 'Шкали' })).toBeNull();
    });
});
