// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AbilityMethodPicker } from '../AbilityMethodPicker';

const model = (over: object = {}) => ({
    method: 'rolled' as const,
    setMethod: vi.fn(),
    setScore: vi.fn(),
    rolls: null,
    roll: vi.fn(),
    rollLocked: false,
    status: { valid: true },
    ...over,
});

const draftValues = {
    name: 'Hero',
    avatar: '',
    alignment: '',
    strength: 15,
    dexterity: 14,
    constitution: 13,
    intelligence: 12,
    wisdom: 10,
    charisma: 8,
} as never;

describe('AbilityMethodPicker', () => {
    afterEach(cleanup);

    it('rolled draft in edit mode (no rolls) renders with a full draft object as scores', () => {
        expect(() =>
            render(
                <AbilityMethodPicker
                    scores={draftValues}
                    model={model({ rollLocked: true })}
                />
            )
        ).not.toThrow();
    });

    it('rollLocked hides the reroll button', () => {
        render(
            <AbilityMethodPicker
                scores={draftValues}
                model={model({ rollLocked: true })}
            />
        );

        expect(screen.queryByText('characters.draft.scores.roll')).toBeNull();
    });

    it('unlocked rolled shows the roll button', () => {
        render(<AbilityMethodPicker scores={draftValues} model={model()} />);

        expect(
            screen.getByText('characters.draft.scores.roll')
        ).toBeTruthy();
    });
});
