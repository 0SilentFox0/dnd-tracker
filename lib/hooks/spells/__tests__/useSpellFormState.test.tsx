// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useSpellFormState } from '@/lib/hooks/spells/useSpellFormState';
import { defaultSpellForm, formToPayload } from '@/lib/utils/spells/model/form';
import type { Spell } from '@/types/content/spells';

const stored = (over: Partial<Spell>) =>
    ({
        ...formToPayload({ ...defaultSpellForm(), name: 'Bolt' }),
        id: 's1',
        ...over,
    }) as Spell;

afterEach(cleanup);

describe('useSpellFormState', () => {
    it('a new spell is clean until it is edited', () => {
        const { result } = renderHook(() => useSpellFormState());

        expect(result.current.dirty).toBe(false);

        act(() => result.current.set({ ...result.current.data, name: 'Ice' }));

        expect(result.current.dirty).toBe(true);
    });

    it('follows the server while clean, a refetch does not replace the edits', () => {
        const { result, rerender } = renderHook(
            ({ spell }) => useSpellFormState(spell),
            { initialProps: { spell: stored({ level: 1 }) } }
        );

        expect(result.current.data).toMatchObject({ name: 'Bolt', level: 1 });

        rerender({ spell: stored({ level: 2 }) });

        expect(result.current.data.level).toBe(2);
        expect(result.current.dirty).toBe(false);

        act(() => result.current.set({ ...result.current.data, name: 'Ice' }));
        rerender({ spell: stored({ level: 3 }) });

        expect(result.current.data).toMatchObject({ name: 'Ice', level: 2 });
        expect(result.current.dirty).toBe(true);
    });
});
