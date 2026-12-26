// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    buildClassBody,
    useClassForm,
} from '@/systems/d20/hooks/classes/useClassForm';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';

const mutate = vi.fn();

const navigateFresh = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/common/confirm/useConfirm', () => ({
    useConfirm: () => vi.fn(),
}));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigateFresh: () => navigateFresh,
}));
vi.mock('@/systems/d20/hooks/classes', () => ({
    useUpdateClass: () => ({ mutateAsync: mutate, isPending: false }),
}));

const initial: ClassFormData = {
    name: '  Воїн  ',
    icon: '',
    color: '',
    hitDie: 10,
    savingThrows: ['strength', 'constitution'],
    proficiencies: { armor: ['Важкі'], weapons: [], tools: [] },
    skillChoices: { count: 2, from: ['athletics'] },
    caster: 'none',
    spellcastingAbility: 'wisdom',
    features: [{ level: 1, abilities: [] }],
    subclassLevel: null,
    subclasses: [],
};

const submitEvent = () =>
    ({ preventDefault: vi.fn() }) as unknown as React.FormEvent;

describe('useClassForm', () => {
    beforeEach(() => vi.clearAllMocks());

    it('збирає з форми тіло запиту: лише змінені поля', async () => {
        const { result } = renderHook(() => useClassForm('c1', 'k1', initial));

        act(() => result.current.form.set((p) => ({ ...p, hitDie: 12 })));
        await act(() => result.current.actions.submit(submitEvent()));

        expect(mutate).toHaveBeenCalledWith({
            classId: 'k1',
            data: { hitDie: 12, _base: { hitDie: expect.any(String) } },
        });
    });

    it('тип заклинача їде разом із характеристикою і списком', async () => {
        const { result } = renderHook(() => useClassForm('c1', 'k1', initial));

        act(() => result.current.form.set((p) => ({ ...p, caster: 'full' })));
        await act(() => result.current.actions.submit(submitEvent()));

        expect(mutate.mock.calls[0][0].data).toMatchObject({
            caster: 'full',
            spellcastingAbility: 'wisdom',
        });
    });

    it('не надсилає, поки у здібностях є помилки', () => {
        const { result } = renderHook(() => useClassForm('c1', 'k1', initial));

        act(() => result.current.abilities.setErrors(2));
        act(() => result.current.actions.submit(submitEvent()));

        expect(mutate).not.toHaveBeenCalled();
    });

    it('порожні підкласи — subclassLevel null', () => {
        expect(
            buildClassBody({ ...initial, subclassLevel: 3, subclasses: [] })
                .subclassLevel
        ).toBeNull();
    });
});
