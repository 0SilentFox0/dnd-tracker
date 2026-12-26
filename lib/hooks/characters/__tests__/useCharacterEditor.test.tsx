// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/api/characters', () => ({
    getCharacter: vi
        .fn()
        .mockResolvedValueOnce({
            id: 'ch1',
            name: 'Арвен',
            level: 3,
            inventory: { equipped: { ring1: 'a1' } },
        })
        .mockResolvedValue({
            id: 'ch1',
            name: 'Арвен',
            level: 4,
            inventory: { equipped: { ring1: 'a1' } },
        }),
    updateCharacter: vi.fn(async () => ({})),
    createCharacter: vi.fn(),
    getCharacters: vi.fn(async () => []),
    levelUpCharacter: vi.fn(),
    deleteCharacter: vi.fn(),
    deleteAllCharacters: vi.fn(),
}));
vi.mock('@/lib/api/campaigns', () => ({
    getCampaignMembers: vi.fn(async () => []),
}));
vi.mock('@/lib/api/races', () => ({ getRaces: vi.fn(async () => []) }));

import '@/lib/test/install-systems';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { getCharacter, updateCharacter } from '@/lib/api/characters';
import { ApiError } from '@/lib/api/client';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { useCharacterEditor } from '@/lib/hooks/characters';

const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
});

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
        <ConfirmProvider>{children}</ConfirmProvider>
    </QueryClientProvider>
);

afterEach(cleanup);

describe('useCharacterEditor', () => {
    it('seeds the form once and keeps user edits across refetches', async () => {
        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch1',
                    onSaved: vi.fn(),
                }),
            { wrapper }
        );

        await waitFor(() =>
            expect(result.current.form.formData.basicInfo.name).toBe('Арвен')
        );
        expect(result.current.equipped).toEqual({ ring1: 'a1' });

        act(() =>
            result.current.form.actions.setFormData((prev) => ({
                ...prev,
                basicInfo: { ...prev.basicInfo, name: 'Арвен II' },
            }))
        );
        await act(() =>
            client.invalidateQueries({ queryKey: ['character', 'c1', 'ch1'] })
        );
        await waitFor(() => expect(result.current.query.data?.level).toBe(4));

        expect(result.current.form.formData.basicInfo.name).toBe('Арвен II');
    });
});

describe('useCharacterEditor fresh seed', () => {
    it('seeds from a fresh fetch, not from an older cached snapshot', async () => {
        vi.mocked(getCharacter).mockResolvedValue({
            id: 'ch2',
            name: "Нове ім'я",
            level: 5,
            inventory: {},
        } as never);

        const fresh = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        fresh.setQueryData(['character', 'c1', 'ch2'], {
            id: 'ch2',
            name: "Старе ім'я",
            level: 4,
            inventory: {},
        });

        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch2',
                    onSaved: vi.fn(),
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={fresh}>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </QueryClientProvider>
                ),
            }
        );

        await waitFor(() => expect(result.current.ready).toBe(true));
        expect(result.current.form.formData.basicInfo.name).toBe("Нове ім'я");
    });
});

describe('useCharacterEditor після збереження', () => {
    it('форма бере значення з відповіді PATCH (+1 від рівня не відкотиться наступним збереженням)', async () => {
        vi.mocked(getCharacter).mockResolvedValue({
            id: 'ch3',
            name: 'Боромир',
            race: 'Людина',
            class: 'Воїн',
            controlledBy: 'u1',
            level: 3,
            strength: 12,
            inventory: {},
        } as never);
        vi.mocked(updateCharacter).mockResolvedValueOnce({
            id: 'ch3',
            name: 'Боромир',
            controlledBy: 'u1',
            level: 4,
            strength: 13,
            inventory: {},
        } as never);

        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch3',
                    onSaved: vi.fn(),
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={qc}>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </QueryClientProvider>
                ),
            }
        );

        await waitFor(() => expect(result.current.ready).toBe(true));

        await act(() =>
            result.current.form.actions.handleSubmit({
                preventDefault: () => {},
            } as never)
        );

        expect(result.current.form.formData.basicInfo.level).toBe(4);
        expect(result.current.form.formData.abilityScores.strength).toBe(13);
    });
});

describe('useCharacterEditor 409', () => {
    it('a save that hits a stale sheet keeps the edits and takes the fresh characteristics', async () => {
        vi.mocked(getCharacter)
            .mockResolvedValueOnce({
                id: 'ch4',
                name: 'Старий',
                race: 'Людина',
                class: 'Воїн',
                controlledBy: 'u1',
                level: 3,
                characteristics: { ws: 30 },
                inventory: {},
            } as never)
            .mockResolvedValue({
                id: 'ch4',
                name: 'Свіжий',
                race: 'Людина',
                class: 'Воїн',
                controlledBy: 'u1',
                level: 3,
                characteristics: { ws: 35 },
                inventory: {},
            } as never);
        vi.mocked(updateCharacter).mockRejectedValueOnce(
            new ApiError('stale', 409, '/x')
        );

        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch4',
                    onSaved: vi.fn(),
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={qc}>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </QueryClientProvider>
                ),
            }
        );

        await waitFor(() => expect(result.current.ready).toBe(true));
        expect(result.current.dirty).toBe(false);

        act(() =>
            result.current.form.actions.setFormData((prev) => ({
                ...prev,
                roleplay: { ...prev.roleplay, languages: ['Elvish'] },
            }))
        );
        expect(result.current.dirty).toBe(true);

        await act(() =>
            result.current.form.actions.handleSubmit({
                preventDefault: () => {},
            } as never)
        );

        const { formData } = result.current.form;

        expect(result.current.form.status.error).toBe('stale');
        expect(formData.roleplay.languages).toEqual(['Elvish']);
        expect(formData.basicInfo.name).toBe('Свіжий');
        expect(formData.characteristics).toEqual({ ws: 35 });
        expect(formData.systemBaseline).toEqual({ ws: 35 });
        expect(result.current.dirty).toBe(true);
    });
});

describe('useCharacterEditor save', () => {
    it('sends only what the form changed, so a stale form cannot undo writes made meanwhile', async () => {
        vi.mocked(getCharacter).mockResolvedValue({
            id: 'ch5',
            name: 'Old',
            race: 'Human',
            class: 'Wizard',
            controlledBy: 'u1',
            level: 3,
            knownSpells: ['s1'],
            spellSlots: { '1': { max: 2, current: 2 } },
            inventory: {},
        } as never);
        vi.mocked(updateCharacter).mockClear();

        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch5',
                    onSaved: vi.fn(),
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={qc}>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </QueryClientProvider>
                ),
            }
        );

        await waitFor(() => expect(result.current.ready).toBe(true));

        act(() => result.current.form.basicInfo.set('name', 'New'));

        await act(() =>
            result.current.form.actions.handleSubmit({
                preventDefault: () => {},
            } as never)
        );

        expect(updateCharacter).toHaveBeenCalledWith('c1', 'ch5', {
            name: 'New',
            _base: expect.any(Object),
        });
    });

    it('a changed level takes the class fields with it', async () => {
        vi.mocked(getCharacter).mockResolvedValue({
            id: 'ch6',
            name: 'Old',
            race: 'Human',
            class: 'Wizard',
            subclass: 'Evocation',
            controlledBy: 'u1',
            level: 3,
            inventory: {},
        } as never);
        vi.mocked(updateCharacter).mockClear();

        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch6',
                    onSaved: vi.fn(),
                }),
            { wrapper }
        );

        await waitFor(() => expect(result.current.ready).toBe(true));

        act(() => result.current.form.basicInfo.set('level', 4));

        await act(() =>
            result.current.form.actions.handleSubmit({
                preventDefault: () => {},
            } as never)
        );

        expect(updateCharacter).toHaveBeenCalledWith('c1', 'ch6', {
            level: 4,
            class: 'Wizard',
            subclass: 'Evocation',
            _base: expect.any(Object),
        });
    });
});

describe('useCharacterEditor without a race', () => {
    it('saves a WFRP hero: the system has no lineage, so no race is demanded', async () => {
        vi.mocked(getCharacter).mockResolvedValue({
            id: 'ch7',
            name: 'Old',
            race: '',
            controlledBy: 'u1',
            level: 1,
            inventory: {},
        } as never);
        vi.mocked(updateCharacter).mockClear();

        const qc = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        qc.setQueryData(campaignKeys.system('c1'), { key: 'wfrp' });

        const { result } = renderHook(
            () =>
                useCharacterEditor({
                    campaignId: 'c1',
                    characterId: 'ch7',
                    onSaved: vi.fn(),
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={qc}>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </QueryClientProvider>
                ),
            }
        );

        await waitFor(() => expect(result.current.ready).toBe(true));

        act(() => result.current.form.basicInfo.set('name', 'New'));

        await act(() =>
            result.current.form.actions.handleSubmit({
                preventDefault: () => {},
            } as never)
        );

        expect(result.current.form.status.error).toBeNull();
        expect(updateCharacter).toHaveBeenCalledWith('c1', 'ch7', {
            name: 'New',
            _base: expect.any(Object),
        });
    });
});
