// @vitest-environment happy-dom
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: DEFAULT_RULES }),
}));

import { useSkillLedger } from '../useSkillLedger';

import { CREATION_SKILL_LEVELS, type SkillLevel } from '@/lib/utils/characters/skills';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';

const refs = {
    ready: true,
    race: null,
    classesById: {},
    featsById: {},
    backgroundsById: {
        bg: {
            id: 'bg',
            skillProficiencies: ['perception'],
            choices: [],
        } as unknown as BackgroundData,
    },
} as unknown as ChoiceRefsView;

const state = {
    backgroundId: 'bg',
    raceChoices: {},
    feats: [],
    classes: [],
};

const scores = {
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 14,
    charisma: 10,
};

const base = {
    campaignId: 'c',
    refs,
    state,
    classMode: true,
    level: 1,
};

const perception = (view: ReturnType<typeof useSkillLedger>['view']) =>
    view!.rows.find((r) => r.skill === 'perception')!;

describe('useSkillLedger', () => {
    it('derives the row from the background and tracks the score live', () => {
        const { result, rerender } = renderHook(
            (p: { wisdom: number }) =>
                useSkillLedger({
                    ...base,
                    scores: { ...scores, wisdom: p.wisdom },
                }),
            { initialProps: { wisdom: 14 } }
        );

        expect(perception(result.current.view)).toMatchObject({
            level: 1,
            mod: 2,
            bonus: 4,
        });

        rerender({ wisdom: 18 });
        expect(perception(result.current.view).bonus).toBe(6);
    });

    it('cycles the manual level into the form skills', () => {
        const { result } = renderHook(() => {
            const [manual, setManual] = useState<Record<string, SkillLevel>>({
                perception: 1,
            });

            return {
                manual,
                ledger: useSkillLedger({
                    ...base,
                    scores,
                    manual,
                    setSkillLevel: (skill, level) =>
                        setManual((m) => ({ ...m, [skill]: level })),
                }),
            };
        });

        act(() => result.current.ledger.cycle!('perception'));
        expect(result.current.manual.perception).toBe(2);
        expect(perception(result.current.ledger.view).level).toBe(2);
    });

    it('skips levels at or below the derived one so each click changes the row', () => {
        const { result } = renderHook(() => {
            const [manual, setManual] = useState<Record<string, SkillLevel>>(
                {}
            );

            return {
                manual,
                ledger: useSkillLedger({
                    ...base,
                    scores,
                    manual,
                    setSkillLevel: (skill, level) =>
                        setManual((m) => ({ ...m, [skill]: level })),
                }),
            };
        });

        act(() => result.current.ledger.cycle!('perception'));
        expect(perception(result.current.ledger.view).level).toBe(2);
    });

    it('walks only the given levels', () => {
        const setSkillLevel = vi.fn();

        const next = (manual: Record<string, SkillLevel>) => {
            const { result } = renderHook(() =>
                useSkillLedger({
                    ...base,
                    scores,
                    manual,
                    setSkillLevel,
                    levels: CREATION_SKILL_LEVELS,
                })
            );

            act(() => result.current.cycle!('stealth'));

            return setSkillLevel.mock.calls.at(-1)?.[1];
        };

        expect(next({})).toBe(1);
        expect(next({ stealth: 1 })).toBe(2);
        expect(next({ stealth: 2 })).toBe(0);
    });

    it('has no cycle for a read-only form', () => {
        const { result } = renderHook(() =>
            useSkillLedger({ ...base, scores })
        );

        expect(result.current.cycle).toBeUndefined();
    });
});
