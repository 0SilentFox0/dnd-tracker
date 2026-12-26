// @vitest-environment happy-dom
import type { FormEvent, ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useUnsavedChangesGuard } from '../useUnsavedChangesGuard';

import '@/lib/test/install-systems';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { useRaceForm } from '@/lib/hooks/races/form/useRaceForm';
import { useSpellFormState } from '@/lib/hooks/spells/useSpellFormState';
import { useUnitEditForm } from '@/lib/hooks/units/form/useUnitEditForm';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import { spellEditPatch } from '@/lib/utils/spells/model/form';
import type { Race } from '@/types/content/races';
import type { Spell } from '@/types/content/spells';
import type { Unit } from '@/types/content/units';

type Body = Record<string, unknown> & { _base: Record<string, string> };

const server = vi.hoisted(() => ({
    bodies: [] as unknown[],
    row: {} as object,
    hold: Promise.resolve(),
    /** the query data: the same object until a test replaces it */
    unit: {
        id: 'u',
        name: 'Wolf',
        level: 1,
        maxHp: 10,
        attacks: [],
        specialAbilities: [],
    },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/hooks/units/useUnits', async () => {
    const { useState } = await import('react');

    const useWrite = () => {
        const [isSuccess, setSuccess] = useState(false);

        return {
            isSuccess,
            mutateAsync: async ({ data }: { data: Body }) => {
                server.bodies.push(data);
                await server.hold;

                const { _base, ...fields } = data;

                server.row = { ...server.row, ...fields };
                setSuccess(true);

                return server.row;
            },
        };
    };

    return {
        useUnit: () => ({ data: server.unit }),
        useUpdateUnit: useWrite,
        useDeleteUnit: () => ({ isSuccess: false }),
    };
});

vi.mock('@/lib/hooks/races/useRaces', async () => {
    const { useState } = await import('react');

    return {
        useRaces: () => ({ data: [] }),
        useUpdateRace: () => {
            const [isSuccess, setSuccess] = useState(false);

            return {
                isSuccess,
                mutateAsync: async ({ data }: { data: Body }) => {
                    server.bodies.push(data);
                    await server.hold;

                    const { _base, ...fields } = data;

                    server.row = { ...server.row, ...fields };
                    setSuccess(true);

                    return server.row;
                },
            };
        },
    };
});

vi.mock('@/lib/hooks/spells', () => ({ useSpellRefs: () => ({ data: [] }) }));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ key: 'dnd5e', system: {} }),
}));

const confirm = vi.fn();

const wrapper = ({ children }: { children: ReactNode }) => (
    <ConfirmContext.Provider value={confirm}>
        {children}
    </ConfirmContext.Provider>
);

const submitEvent = { preventDefault: () => {} } as FormEvent;

const flush = () => act(async () => void (await Promise.resolve()));

const otherDraft = () =>
    renderHook(() => useUnsavedChangesGuard(true), { wrapper });

function asksToLeave() {
    const unload = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(unload);

    return unload.defaultPrevented;
}

const sent = (n: number) => server.bodies[n] as Body;

const fields = ({ _base, ...rest }: Body) => rest;

beforeEach(() => {
    confirm.mockReset().mockResolvedValue(false);
    server.bodies = [];
    server.hold = Promise.resolve();
});

afterEach(cleanup);

describe('staying on a saved form because another draft is unsaved', () => {
    const unitForm = () => {
        server.row = server.unit as unknown as Unit;

        return renderHook(() => useUnitEditForm('c', 'u'), { wrapper });
    };

    it('a unit sends only the new edit, over the written row', async () => {
        const other = otherDraft();

        const view = unitForm();

        act(() => view.result.current.form.change({ maxHp: 20 }));
        await act(() => view.result.current.actions.submit(submitEvent));
        await flush();
        expect(view.result.current.form.dirty).toBe(false);

        act(() => view.result.current.form.change({ name: 'Dire wolf' }));
        await act(() => view.result.current.actions.submit(submitEvent));
        await flush();

        expect(fields(sent(1))).toEqual({ name: 'Dire wolf' });
        expect(sent(1)._base).toEqual({ name: fieldFingerprint('Wolf') });

        act(() => view.result.current.form.change({ maxHp: 30 }));
        other.unmount();
        expect(asksToLeave()).toBe(true);
    });

    it('a unit keeps what was typed while the save was under way', async () => {
        otherDraft();

        const view = unitForm();

        let release = () => {};

        server.hold = new Promise<void>((done) => (release = done));
        act(() => view.result.current.form.change({ maxHp: 20 }));

        let saving = Promise.resolve();

        act(() => {
            saving = view.result.current.actions.submit(submitEvent);
        });
        act(() => view.result.current.form.change({ name: 'Dire wolf' }));
        await act(async () => {
            release();
            await saving;
        });

        expect(view.result.current.form.data.name).toBe('Dire wolf');
        expect(view.result.current.form.data.maxHp).toBe(20);
        expect(view.result.current.form.dirty).toBe(true);

        await act(() => view.result.current.actions.submit(submitEvent));

        expect(fields(sent(1))).toEqual({ name: 'Dire wolf' });
    });

    it('a race sends only the new edit, over the written row', async () => {
        otherDraft();

        const race = {
            id: 'r',
            name: 'Human',
            color: '#111111',
            availableSkills: [],
        } as unknown as Race;

        server.row = race;

        const view = renderHook(() => useRaceForm('c', race), { wrapper });

        const edit = (patch: { name?: string; color?: string }) =>
            act(() =>
                view.result.current.form.set((data) => ({ ...data, ...patch }))
            );

        edit({ color: '#222222' });
        await act(() => view.result.current.actions.submit(submitEvent));
        await flush();
        edit({ name: 'Elf' });
        await act(() => view.result.current.actions.submit(submitEvent));

        expect(fields(sent(1))).toEqual({ name: 'Elf' });
        expect(sent(1)._base).toEqual({ name: fieldFingerprint('Human') });
    });

    it('a spell counts the next edit from the written row', async () => {
        const spell = {
            id: 's',
            name: 'Bolt',
            level: 1,
            executionMode: 'manual',
            groupId: null,
            icon: null,
            description: '',
        } as unknown as Spell;

        const view = renderHook(() => useSpellFormState(spell));

        const form = () => view.result.current;

        act(() => form().set({ ...form().data, level: 2 }));

        const submitted = form();

        act(() => form().set({ ...form().data, description: 'typed' }));
        await act(() =>
            submitted.rebasing(async () => ({ ...spell, level: 2 }))(null)
        );

        expect(form().data.level).toBe(2);
        expect(form().data.description).toBe('typed');
        expect(form().dirty).toBe(true);
        expect(
            Object.keys(
                spellEditPatch(form().seed, form().data, form().stored as Spell)
            ).sort()
        ).toEqual(['_base', 'description']);
    });
});
