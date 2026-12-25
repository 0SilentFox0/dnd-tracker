// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ConditionsDialog } from '@/components/battle/dm/ConditionsDialog';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { hero } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';
import { CONDITION_5E_KEYS } from '@/systems/d20/rules/conditions/keys';

enableRealIntl();

afterEach(cleanup);

const standard = ruleSystemOf(DEFAULT_RULES).conditionSet;

describe('ConditionsDialog', () => {
    it('рендерить усі стани з описом', () => {
        render(
            <ConditionsDialog
                standard={standard}
                participant={hero}
                onClose={vi.fn()}
                onSubmit={vi.fn()}
            />
        );

        expect(screen.getAllByRole('radio')).toHaveLength(
            CONDITION_5E_KEYS.length
        );
        expect(screen.getByText('Повалений')).toBeTruthy();
        expect(screen.getByText(/Недолік на власні атаки/)).toBeTruthy();
    });

    it('a base without saves does not offer to end a condition by one', () => {
        const show = (system: string) => {
            cleanup();
            render(
                <ConditionsDialog
                    standard={
                        ruleSystemOf({ system: { key: system } }).conditionSet
                    }
                    participant={hero}
                    onClose={vi.fn()}
                    onSubmit={vi.fn()}
                />
            );

            return screen.queryByText(/Рятівний кидок/);
        };

        expect(show('dnd5e')).not.toBeNull();
        expect(show('wfrp')).toBeNull();
    });

    it('«Накласти» викликає onSubmit з apply', () => {
        const onSubmit = vi.fn();

        render(
            <ConditionsDialog
                standard={standard}
                participant={hero}
                onClose={vi.fn()}
                onSubmit={onSubmit}
            />
        );

        fireEvent.click(screen.getByText('Повалений'));
        fireEvent.change(screen.getByLabelText(/Раунди/), {
            target: { value: '3' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Накласти' }));

        expect(onSubmit).toHaveBeenCalledWith({
            action: 'apply',
            participantId: 'hero',
            condition: 'prone',
            rounds: 3,
        });
    });

    it('порожній словник станів блокує «Накласти» без condition: undefined', () => {
        const onSubmit = vi.fn();

        render(
            <ConditionsDialog
                standard={{ ...standard, keys: [] }}
                participant={hero}
                onClose={vi.fn()}
                onSubmit={onSubmit}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Накласти' }));

        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('понад 24 години (14400 раундів) блокують «Накласти» (межа з CONDITION_LIMITS)', () => {
        const onSubmit = vi.fn();

        render(
            <ConditionsDialog
                standard={standard}
                participant={hero}
                onClose={vi.fn()}
                onSubmit={onSubmit}
            />
        );

        fireEvent.change(screen.getByLabelText(/Раунди/), {
            target: { value: '14401' },
        });

        expect(
            (
                screen.getByRole('button', {
                    name: 'Накласти',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);

        fireEvent.change(screen.getByLabelText(/Раунди/), {
            target: { value: '14400' },
        });

        expect(
            (
                screen.getByRole('button', {
                    name: 'Накласти',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false);
    });

    it('поточний стан має «Зняти»', () => {
        const onSubmit = vi.fn();

        const [afflicted] = applyCondition5e([hero], 'hero', {
            key: 'prone',
            rounds: 2,
            source: undefined,
            sourceName: 'ДМ',
            timedKey: 't',
            round: 1,
            rules: DEFAULT_RULES,
        }).participants;

        render(
            <ConditionsDialog
                standard={standard}
                participant={afflicted}
                onClose={vi.fn()}
                onSubmit={onSubmit}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Зняти' }));

        expect(onSubmit).toHaveBeenCalledWith({
            action: 'remove',
            participantId: 'hero',
            condition: 'prone',
        });
    });

    it("новий стан з'являється в «Поточні стани» без перевідкриття", () => {
        const { rerender } = render(
            <ConditionsDialog
                standard={standard}
                participant={hero}
                onClose={vi.fn()}
                onSubmit={vi.fn()}
            />
        );

        expect(screen.queryByText('Поточні стани')).toBeNull();

        const [afflicted] = applyCondition5e([hero], 'hero', {
            key: 'prone',
            rounds: 2,
            source: undefined,
            sourceName: 'ДМ',
            timedKey: 't',
            round: 1,
            rules: DEFAULT_RULES,
        }).participants;

        rerender(
            <ConditionsDialog
                standard={standard}
                participant={afflicted}
                onClose={vi.fn()}
                onSubmit={vi.fn()}
            />
        );

        expect(screen.getByText('Поточні стани')).toBeTruthy();
    });

    it('custom-стани кампанії показуються й накладаються за ключем', () => {
        const onSubmit = vi.fn();

        const custom = [
            {
                key: 'custom:pacified',
                name: 'Умиротворений',
                description: 'Не воює',
                markers: [] as never[],
            },
        ];

        render(
            <ConditionsDialog
                standard={standard}
                participant={hero}
                custom={custom}
                onClose={vi.fn()}
                onSubmit={onSubmit}
            />
        );

        expect(screen.getAllByRole('radio')).toHaveLength(
            CONDITION_5E_KEYS.length + 1
        );

        fireEvent.click(screen.getByText('Умиротворений'));
        fireEvent.click(screen.getByRole('button', { name: 'Накласти' }));

        expect(onSubmit).toHaveBeenCalledWith({
            action: 'apply',
            participantId: 'hero',
            condition: 'custom:pacified',
            rounds: undefined,
        });
    });
});
