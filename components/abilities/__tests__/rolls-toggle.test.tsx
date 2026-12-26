// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RollsToggle } from '../editor/RollsToggle';

import type { Ability } from '@/lib/utils/abilities/schema';

vi.mock('../editor/editor-context', () => ({ useErrorsUnder: () => [] }));

const ability = (effects: unknown[]) =>
    ({
        id: 'a',
        name: 'A',
        trigger: { event: 'attack', phase: 'after', role: 'target' },
        effects,
    }) as unknown as Ability;

const shown = (effects: unknown[]) => {
    render(
        <RollsToggle
            ability={ability(effects)}
            path="0"
            onChange={() => {}}
        />
    );

    return screen.queryByRole('radiogroup') !== null;
};

afterEach(cleanup);

describe('"who rolls" switch', () => {
    it.each([
        ['a strike back', [{ kind: 'strikeBack', usesReaction: true }], true],
        [
            'a nested strike back',
            [{ kind: 'when', then: [{ kind: 'strikeBack' }] }],
            true,
        ],
        ['neither', [{ kind: 'note', text: 'x' }], false],
    ])('for %s', (_, effects, expected) => {
        expect(shown(effects)).toBe(expected);
    });
});
