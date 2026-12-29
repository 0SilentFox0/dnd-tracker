// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { getCampaignRules, updateCampaignRules } from '@/lib/api/rules';
import { type RulesFormState, useRulesForm } from '@/lib/hooks/rules-form';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/lib/api/rules', () => ({
    getCampaignRules: vi.fn(),
    updateCampaignRules: vi.fn(),
}));

describe('useRulesForm', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getCampaignRules).mockResolvedValue(DEFAULT_RULES);
        vi.mocked(updateCampaignRules).mockImplementation(
            async (_id, patch) =>
                ({ ...DEFAULT_RULES, ...patch }) as typeof DEFAULT_RULES
        );
    });

    const setup = async (opts?: Parameters<typeof useRulesForm>[1]) => {
        const client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                <ConfirmProvider>{children}</ConfirmProvider>
            </QueryClientProvider>
        );

        const view = renderHook(() => useRulesForm('c1', opts), { wrapper });

        await waitFor(() => expect(view.result.current.isLoading).toBe(false));

        const result = {
            get current() {
                const { current } = view.result;

                return { ...current, form: current.form as RulesFormState };
            },
        };

        return { ...view, result };
    };

    it('asks before leaving an edited rule, but not for another page of the builder', async () => {
        const keeps = (url: URL) => url.pathname.startsWith('/rules');

        const { result } = await setup({ keeps });

        const link = (href: string) => {
            const anchor = document.body.appendChild(
                Object.assign(document.createElement('a'), { href })
            );

            const click = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
            });

            act(() => void anchor.dispatchEvent(click));
            anchor.remove();

            return click.defaultPrevented;
        };

        expect(link('/elsewhere')).toBe(false);

        act(() =>
            result.current.form.set('heroScaling', {
                ...DEFAULT_RULES.heroScaling,
                hpBaseLevels: 5,
            } as never)
        );

        expect(link('/rules/combat')).toBe(false);
        expect(link('/elsewhere')).toBe(true);
    });

    it('starts from the server rules and is clean', async () => {
        const { result } = await setup();

        expect(result.current.form.data).toEqual(DEFAULT_RULES);
        expect(result.current.isDirty).toBe(false);
    });

    it('switching the system key away and back keeps explicit modules and stays clean', async () => {
        const system = { key: 'homm', modules: ['lair'] };

        vi.mocked(getCampaignRules).mockResolvedValue({
            ...DEFAULT_RULES,
            system,
        } as typeof DEFAULT_RULES);

        const { result } = await setup();

        act(() => result.current.form.set('system', { key: 'dnd5e' }));
        expect(result.current.isDirty).toBe(true);

        act(() => result.current.form.set('system', { key: 'homm' }));
        expect(result.current.isDirty).toBe(false);
        expect(result.current.form.data.system).toEqual(system);
    });

    it('set marks the form dirty and save patches only changed sections', async () => {
        const { result } = await setup();

        act(() =>
            result.current.form.set('heroScaling', {
                ...DEFAULT_RULES.heroScaling,
                hpBaseLevels: 5,
            })
        );

        expect(result.current.isDirty).toBe(true);

        await act(() => result.current.save());

        expect(updateCampaignRules).toHaveBeenCalledWith('c1', {
            heroScaling: { ...DEFAULT_RULES.heroScaling, hpBaseLevels: 5 },
            _base: { heroScaling: expect.any(String) },
        });
        expect(result.current.isDirty).toBe(false);
    });

    it('setting a value back to the server one is not dirty', async () => {
        const { result } = await setup();

        act(() =>
            result.current.form.set('heroScaling', {
                ...DEFAULT_RULES.heroScaling,
                hpBaseLevels: 5,
            })
        );
        act(() =>
            result.current.form.set('heroScaling', DEFAULT_RULES.heroScaling)
        );

        expect(result.current.isDirty).toBe(false);
    });

    it('fills empty dice cells with the default progression on save', async () => {
        const { result } = await setup();

        act(() =>
            result.current.form.set('heroScaling', {
                ...DEFAULT_RULES.heroScaling,
                meleeDiceByLevel: { 1: '2d6' },
            })
        );

        await act(() => result.current.save());

        const patch = vi.mocked(updateCampaignRules).mock.calls[0][1];

        const table = patch.heroScaling?.meleeDiceByLevel;

        expect(Object.keys(table ?? {})).toHaveLength(20);
        expect(table?.['1']).toBe('2d6');
        expect(table?.['2']).toBe('1d6');
    });

    it('conditions patch never carries custom conditions', async () => {
        vi.mocked(getCampaignRules).mockResolvedValue({
            ...DEFAULT_RULES,
            conditions: {
                ...DEFAULT_RULES.conditions,
                custom: [
                    {
                        key: 'custom:x',
                        name: 'X',
                        description: '',
                        markers: [],
                    },
                ],
            },
        });

        const { result } = await setup();

        act(() =>
            result.current.form.set('conditions', {
                ...result.current.form.data.conditions,
                enabled: true,
            })
        );

        await act(() => result.current.save());

        expect(updateCampaignRules).toHaveBeenCalledWith('c1', {
            conditions: {
                enabled: true,
                exhaustion: DEFAULT_RULES.conditions.exhaustion,
            },
            _base: { conditions: expect.any(String) },
        });
    });

    it('keeps a change made while the save was on its way', async () => {
        let answer = () => {};

        vi.mocked(updateCampaignRules).mockImplementation(
            (_id, patch) =>
                new Promise((resolve) => {
                    answer = () =>
                        resolve({
                            ...DEFAULT_RULES,
                            ...patch,
                        } as never);
                })
        );

        const { result } = await setup();

        act(() =>
            result.current.form.set('heroScaling', {
                ...DEFAULT_RULES.heroScaling,
                hpBaseLevels: 5,
            })
        );

        let saving!: Promise<boolean | null>;

        act(() => {
            saving = result.current.save();
        });
        await waitFor(() => expect(updateCampaignRules).toHaveBeenCalled());

        const items = {
            ...DEFAULT_RULES.items,
            enabled: !DEFAULT_RULES.items.enabled,
        };

        act(() => result.current.form.set('items', items));

        await act(async () => {
            answer();
            await saving;
        });

        expect(result.current.dirtyKeys).toEqual(['items']);
        expect(result.current.form.data.items).toEqual(items);
    });

    it('reset returns the server data', async () => {
        const { result } = await setup();

        act(() =>
            result.current.form.set('initiative', {
                heroMin: 1,
                heroMax: 2,
                mode: 'static',
            })
        );
        act(() => result.current.reset());

        expect(result.current.form.data).toEqual(DEFAULT_RULES);
        expect(result.current.isDirty).toBe(false);
    });

    it('exposes dirtyKeys and resets a single section', async () => {
        const { result } = await setup();

        act(() =>
            result.current.form.set('heroScaling', {
                ...DEFAULT_RULES.heroScaling,
                hpBaseLevels: 5,
            })
        );
        act(() =>
            result.current.form.set('items', {
                ...DEFAULT_RULES.items,
                enabled: !DEFAULT_RULES.items.enabled,
            })
        );

        expect(result.current.dirtyKeys).toEqual(['heroScaling', 'items']);

        act(() => result.current.resetKey('heroScaling'));

        expect(result.current.dirtyKeys).toEqual(['items']);
        expect(result.current.form.data.heroScaling).toEqual(
            DEFAULT_RULES.heroScaling
        );
    });

    it('initial rules skip the request', async () => {
        const client = new QueryClient();

        const view = renderHook(
            () => useRulesForm('c1', { initial: DEFAULT_RULES }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={client}>
                        <ConfirmProvider>{children}</ConfirmProvider>
                    </QueryClientProvider>
                ),
            }
        );

        expect(view.result.current.form?.data).toEqual(DEFAULT_RULES);
        expect(getCampaignRules).not.toHaveBeenCalled();
    });

    it('a section edited while its save runs stands on what that save stored', async () => {
        let land = () => {};

        vi.mocked(updateCampaignRules).mockImplementationOnce(
            (_id, patch) =>
                new Promise((resolve) => {
                    land = () =>
                        resolve({
                            ...DEFAULT_RULES,
                            ...patch,
                        } as typeof DEFAULT_RULES);
                })
        );

        const { result } = await setup();

        const levels = (hpBaseLevels: number) =>
            act(() =>
                result.current.form.set('heroScaling', {
                    ...DEFAULT_RULES.heroScaling,
                    hpBaseLevels,
                } as never)
            );

        levels(7);

        let saving = Promise.resolve<boolean | null>(true);

        act(() => {
            saving = result.current.save();
        });
        await waitFor(() => expect(updateCampaignRules).toHaveBeenCalled());
        levels(9);
        await act(async () => {
            land();
            await saving;
        });
        await act(async () => void (await result.current.save()));

        const [first, second] = vi.mocked(updateCampaignRules).mock.calls;

        expect(second![1]._base!.heroScaling).toBe(
            fieldFingerprint(first![1].heroScaling)
        );
    });
});
