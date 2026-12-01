// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CustomConditionsList } from '../CustomConditionsList';

type Custom = Parameters<typeof CustomConditionsList>[0]['custom'];

const pacified = {
    key: 'custom:pacified',
    name: 'Pacified',
    description: 'Will not fight',
    markers: ['no_damage_dealt', 'no_hostile_spells'],
} as unknown as Custom[number];

const bare = {
    key: 'custom:bare',
    name: 'Bare',
    description: '',
    markers: [],
} as unknown as Custom[number];

afterEach(cleanup);

describe('CustomConditionsList', () => {
    it('renders nothing for an empty list', () => {
        const { container } = render(
            <CustomConditionsList
                custom={[]}
                isPending={false}
                onRemove={vi.fn()}
            />
        );

        expect(container.innerHTML).toBe('');
    });

    it('shows description and translated markers when present', () => {
        render(
            <CustomConditionsList
                custom={[pacified]}
                isPending={false}
                onRemove={vi.fn()}
            />
        );

        expect(screen.getByText('Will not fight')).toBeTruthy();
        expect(
            screen.getByText(
                'abilityRegistry.options.condition.no_damage_dealt, abilityRegistry.options.condition.no_hostile_spells'
            )
        ).toBeTruthy();
    });

    it('omits description and marker rows when empty', () => {
        render(
            <CustomConditionsList
                custom={[bare]}
                isPending={false}
                onRemove={vi.fn()}
            />
        );

        expect(screen.getByText('Bare')).toBeTruthy();
        expect(document.querySelectorAll('p')).toHaveLength(0);
    });

    it('removes the clicked condition only, passing the whole entry', () => {
        const onRemove = vi.fn();

        render(
            <CustomConditionsList
                custom={[pacified, bare]}
                isPending={false}
                onRemove={onRemove}
            />
        );

        fireEvent.click(screen.getByTestId('remove-custom:bare'));

        expect(onRemove).toHaveBeenCalledTimes(1);
        expect(onRemove).toHaveBeenCalledWith(bare);
    });

    it('disables the remove buttons while a removal is pending', () => {
        const onRemove = vi.fn();

        render(
            <CustomConditionsList
                custom={[pacified]}
                isPending
                onRemove={onRemove}
            />
        );

        const button = screen.getByTestId(
            'remove-custom:pacified'
        ) as HTMLButtonElement;

        expect(button.disabled).toBe(true);

        fireEvent.click(button);

        expect(onRemove).not.toHaveBeenCalled();
    });

    it('labels the remove button with the condition name', () => {
        render(
            <CustomConditionsList
                custom={[pacified]}
                isPending={false}
                onRemove={vi.fn()}
            />
        );

        expect(
            screen
                .getByTestId('remove-custom:pacified')
                .getAttribute('aria-label')
        ).toBe('rules.customConditions.removeAria {"name":"Pacified"}');
    });
});
