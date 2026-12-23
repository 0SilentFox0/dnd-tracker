// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useDeskZones } from '../useDeskZones';

const layout = {
    ref: () => {},
    measured: true,
    scenesInDrawer: false,
    contextInDrawer: false,
};

const ai = { close: () => {}, openPanel: () => {} };

describe('useDeskZones', () => {
    it.each(['entities', 'summary'] as const)(
        'the %s sheet does not come back after editing',
        (name) => {
            const { result, rerender } = renderHook(
                (editing: boolean) =>
                    useDeskZones(layout, { hasContext: true, editing, ai }),
                { initialProps: false }
            );

            act(() => result.current.right.open(name));
            expect(result.current.right.sheet).toBe(name);

            rerender(true);
            rerender(false);
            expect(result.current.right.sheet).toBeNull();
        }
    );
});
