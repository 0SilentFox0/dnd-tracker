// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PresetConfirm } from '../PresetConfirm';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';

beforeEach(() => mockMatchMedia(false));

afterEach(cleanup);

const show = (overwrites: boolean, removed: string[] = []) => {
    const onConfirm = vi.fn();

    render(
        <PresetConfirm
            title="Three actions"
            sections={['Actions']}
            removed={removed}
            overwrites={overwrites}
            onConfirm={onConfirm}
            onCancel={vi.fn()}
        />
    );

    return onConfirm;
};

describe('PresetConfirm', () => {
    it('lists the sections and applies', () => {
        const onConfirm = show(false);

        expect(screen.getByRole('listitem')).toHaveTextContent('Actions');
        expect(screen.queryByRole('alert')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'rulePresets.confirm.apply' })
        );

        expect(onConfirm).toHaveBeenCalled();
    });

    it('names what leaves the rules', () => {
        show(false, ['Fatigue']);

        expect(screen.getByText('rulePresets.confirm.removed')).toBeDefined();
        expect(screen.getByText('Fatigue')).toBeDefined();
    });

    it('warns about unsaved edits', () => {
        show(true);

        expect(screen.getByRole('alert')).toHaveTextContent(
            'rulePresets.confirm.unsaved'
        );
    });
});
