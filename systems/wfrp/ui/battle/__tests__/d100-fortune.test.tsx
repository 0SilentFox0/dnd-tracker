// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WFRP_RULES } from '../../../rules/rules-preset';
import { SCENE_SLOT } from '../../../rules/slots';
import { D100RollBody } from '../D100RollBody';

import type { RollBodyProps } from '@/components/systems/types';
import { ParticipantSide } from '@/lib/constants/battle';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';

enableRealIntl();

const model = (available: boolean, fortune?: 'reroll' | 'sl') => {
    const actions = {
        roll: vi.fn(),
        aiRoll: vi.fn(),
        back: vi.fn(),
        setSystemInput: vi.fn(),
    };

    const wizard = {
        state: {
            index: 0,
            diceSlots: [],
            strikes: [{ targetId: 't', damage: [] }],
            targetIds: ['t'],
            ...(fortune && { system: FORTUNE_INPUT.write({ kind: fortune }) }),
        },
        view: {
            judged: { target: null, attackerSide: undefined },
            targets: [],
            attacker: {
                abilities: {},
                battleData: {
                    system: {
                        key: 'wfrp',
                        data: { fortune: available ? 2 : 0 },
                    },
                },
            },
        },
        actions,
    } as unknown as RollBodyProps['wizard'];

    return { wizard, actions };
};

describe('D100RollBody Fortune', () => {
    afterEach(cleanup);

    it('shows the toggle only when Fortune is available', () => {
        render(<D100RollBody wizard={model(false).wizard} />);
        expect(screen.queryByRole('group', { name: 'Удача' })).toBeNull();
        cleanup();

        const { wizard, actions } = model(true);

        render(<D100RollBody wizard={wizard} />);
        expect(screen.getByRole('group', { name: 'Удача' })).toBeTruthy();
        expect(screen.getByText(/Залишилось Удачі: 2/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Перекинути' }));
        expect(actions.setSystemInput).toHaveBeenCalledWith(
            FORTUNE_INPUT.write({ kind: 'reroll' })
        );
    });

    it('manual reroll asks for a second roll before sending both', () => {
        const { wizard, actions } = model(true, 'reroll');

        render(<D100RollBody wizard={wizard} />);
        fireEvent.click(screen.getByRole('button', { name: 'Ручний' }));
        expect(screen.getByText('Перший кидок')).toBeTruthy();
        fireEvent.change(screen.getByLabelText('1–100'), {
            target: { value: '73' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Кинути' }));

        expect(actions.roll).not.toHaveBeenCalled();
        expect(screen.getByText('Другий кидок (перекидання)')).toBeTruthy();

        fireEvent.change(screen.getByLabelText('1–100'), {
            target: { value: '12' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Кинути' }));

        expect(actions.roll).toHaveBeenCalledWith(73, 12);
    });
});

describe('D100RollBody Momentum', () => {
    afterEach(cleanup);

    const shown = (
        preset: 'legacy' | 'canon5e',
        held: { side?: boolean; own?: boolean }
    ) => {
        const { wizard } = model(false);

        const { view } = wizard as unknown as {
            view: Record<string, unknown>;
        };

        view.rules = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset } });
        view.judged = {
            target: null,
            attackerSide: ParticipantSide.ALLY,
            sceneState: SCENE_SLOT.write(
                held.side ? { [ParticipantSide.ALLY]: true } : {}
            ),
        };
        view.attacker = {
            basicInfo: { id: 'a', side: ParticipantSide.ALLY },
            abilities: {},
            battleData: {
                activeEffects: [],
                system: { key: 'wfrp', data: { momentum: held.own || undefined } },
            },
        };

        render(<D100RollBody wizard={wizard} />);

        return screen.getByText(/Momentum/).textContent;
    };

    it('canon reads the Momentum of the attacker, not of the side', () => {
        expect(shown('canon5e', { own: true })).toBe('Momentum: у вас');
        cleanup();
        expect(shown('canon5e', { side: true })).toBe('Momentum немає');
    });

    it('legacy keeps the Momentum of the side', () => {
        expect(shown('legacy', { side: true })).toBe('Momentum: ваша сторона');
        cleanup();
        expect(shown('legacy', { own: true })).toBe('Momentum немає');
    });
});
