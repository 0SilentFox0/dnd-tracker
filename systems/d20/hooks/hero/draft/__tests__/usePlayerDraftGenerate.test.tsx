// @vitest-environment happy-dom
import { type ReactNode, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePlayerDraftGenerate } from '../usePlayerDraftGenerate';

import { getDraftPortraitPools } from '@/lib/api/characters';
import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { RollStep } from '@/lib/hooks/characters';
import { mulberry32 } from '@/lib/utils/common/rng';
import { sorcerer } from '@/systems/d20/__tests__/rules/choices/fixtures';
import { emptyDraft, type RollKey } from '@/systems/d20/hooks/hero/draft/form-helpers';
import type { DraftInput } from '@/types/characters';

vi.mock('@/lib/api/characters', () => ({ getDraftPortraitPools: vi.fn() }));

const RACES = ['Elf', 'Orc'];

const calls: string[] = [];

let steps: Array<RollStep<RollKey>> = [];

const start = (next: Array<RollStep<RollKey>>) => {
    calls.push('start');
    steps = next;
};

const setup = ({
    initial,
    classBased = false,
    raceNames = RACES,
}: {
    initial?: Partial<DraftInput>;
    classBased?: boolean;
    raceNames?: string[];
} = {}) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
        () => {
            const [values, setValues] = useState<DraftInput>({
                ...emptyDraft('en'),
                ...initial,
            });

            const { generate } = usePlayerDraftGenerate({
                campaignId: 'c1',
                values,
                setValues: (next) => {
                    calls.push('values');
                    setValues(next);
                },
                start,
                raceNames,
                classBased,
                classes: [sorcerer],
                autoGenerate: false,
            });

            return { values, setValues, generate };
        },
        { wrapper }
    );

    return result;
};

const finals = () => Object.fromEntries(steps.map((s) => [s.key, s.final]));

const scoresOf = (v: DraftInput) => ABILITY_KEYS.map((k) => v[k]);

describe('usePlayerDraftGenerate', () => {
    beforeEach(() => {
        calls.length = 0;
        steps = [];
        vi.spyOn(Math, 'random').mockImplementation(mulberry32(7));
        vi.spyOn(Date, 'now').mockReturnValue(1234);
        vi.mocked(getDraftPortraitPools)
            .mockReset()
            .mockResolvedValue({ pools: {} });
    });

    afterEach(() => vi.restoreAllMocks());

    it('rolls a whole hero field by field and shows what it wrote', () => {
        const result = setup();

        act(() => result.current.generate.all());

        const { values } = result.current;

        expect(calls).toEqual(['values', 'start']);
        expect(steps.map((s) => s.key)).toEqual([
            'race',
            'archetype',
            'class',
            'alignment',
            'name',
            ...ABILITY_KEYS,
            'background',
        ]);
        expect(finals()).toMatchObject({
            race: values.race,
            class: values.class,
            alignment: values.alignment,
            name: values.name,
            background: values.background,
            strength: values.strength,
        });
        expect(finals().archetype).toBe(
            `characters.archetypes.${values.archetype}.name`
        );
        expect(RACES).toContain(steps[0].pool());
        expect(steps.at(-1)?.pool()).toBe('');
        expect({
            values,
            pools: steps.map((s) => s.pool()),
        }).toMatchSnapshot();
    });

    it('class mode rolls a campaign class, a ready portrait goes second', async () => {
        vi.mocked(getDraftPortraitPools).mockResolvedValue({
            pools: { Elf: ['/a.webp', '/b.webp'], Orc: ['/c.webp', '/d.webp'] },
        });

        const result = setup({ classBased: true, initial: { race: 'Elf' } });

        await waitFor(() =>
            expect(result.current.generate.canPortrait).toBe(true)
        );
        act(() => result.current.generate.all());

        expect(steps.map((s) => s.key).slice(0, 4)).toEqual([
            'race',
            'avatar',
            'class',
            'alignment',
        ]);
        expect(steps[2].pool()).toBe('Sorcerer');
        expect(finals().avatar).toBe(result.current.values.avatar);
        expect(result.current.values).toMatchObject({
            classId: sorcerer.id,
            class: 'Sorcerer',
            primaryAbility: 'charisma',
        });
        expect(result.current.values.avatar).toMatchSnapshot();
    });

    it('a portrait that loads late lands only on the race it was rolled for', async () => {
        let load: (value: { pools: Record<string, string[]> }) => void = () => {};

        vi.mocked(getDraftPortraitPools).mockImplementation(
            () => new Promise((resolve) => (load = resolve))
        );

        const pools = { Elf: ['/elf.webp'], Orc: ['/orc.webp'] };

        const kept = setup();

        act(() => kept.current.generate.all());
        expect(kept.current.values.avatar).toBeUndefined();
        await act(async () => load({ pools }));
        expect(kept.current.values.avatar).toBe(
            pools[kept.current.values.race as 'Elf' | 'Orc'][0]
        );

        const changed = setup();

        act(() => changed.current.generate.all());
        act(() =>
            changed.current.setValues((prev) => ({ ...prev, race: 'Dwarf' }))
        );
        await act(async () => load({ pools }));
        expect(changed.current.values.avatar).toBeUndefined();
    });

    it('rerolls the name, the scores and the story one at a time', () => {
        const result = setup({ initial: { race: 'Elf', method: 'pointBuy' } });

        act(() => result.current.generate.name());
        expect(finals()).toEqual({ name: result.current.values.name });
        expect(result.current.values.name).not.toBe('');

        act(() => result.current.generate.scores());
        expect(steps.map((s) => s.final)).toEqual(
            scoresOf(result.current.values)
        );
        expect(result.current.values).toMatchObject({
            method: 'standard',
            primaryAbility: 'strength',
        });

        act(() => result.current.generate.backstory());
        expect(finals()).toEqual({
            background: result.current.values.background,
        });
        expect(result.current.values.goals?.length).toBeGreaterThan(0);
        expect(calls).toEqual(Array(3).fill(['values', 'start']).flat());
        expect(result.current.values).toMatchSnapshot();
    });

    it('scores follow the picked class', () => {
        const result = setup({
            classBased: true,
            initial: { classId: sorcerer.id },
        });

        act(() => result.current.generate.scores());

        expect(result.current.values).toMatchObject({
            charisma: 15,
            primaryAbility: 'charisma',
        });
    });

    it('another portrait is never the one already shown', async () => {
        vi.mocked(getDraftPortraitPools).mockResolvedValue({
            pools: { Elf: ['/a.webp', '/b.webp'] },
        });

        const result = setup({ initial: { race: 'Elf', avatar: '/a.webp' } });

        await waitFor(() =>
            expect(result.current.generate.canPortrait).toBe(true)
        );
        act(() => result.current.generate.portrait());
        expect(result.current.values.avatar).toBe('/b.webp');
        expect(finals()).toEqual({ avatar: '/b.webp' });
        expect(['/a.webp', '/b.webp']).toContain(steps[0].pool());

        act(() => result.current.generate.portrait());
        expect(result.current.values.avatar).toBe('/a.webp');
    });
});
