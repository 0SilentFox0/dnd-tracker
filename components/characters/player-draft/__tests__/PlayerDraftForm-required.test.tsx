// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlayerDraftForm } from '../PlayerDraftForm';

import '@/lib/test/install-systems';

const state = vi.hoisted(() => ({
    races: { data: [] as { name: string }[], isSuccess: true },
    classes: undefined as unknown,
}));

vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: undefined }),
}));
vi.mock('@/lib/hooks/races', () => ({ useRaces: () => state.races }));
vi.mock('@/lib/hooks/characters', async () => ({
    ...(await vi.importActual<object>(
        '@/lib/hooks/characters/useDraftTabs'
    )),
    useAlignmentLabel: () => (value: string | null | undefined) => value ?? '',
    useArchetypeOptions: () => ({ options: [] }),
    useChoiceRefs: () => ({ ready: false }),
    useSkillLedger: () => ({ view: null }),
    usePlayerDraftForm: () => ({
        form: {
            values: { name: 'A', race: '', class: 'x', classId: '' },
            set: vi.fn(),
            setArchetype: vi.fn(),
            classes: state.classes,
        },
        choices: { enabled: false },
        generate: {},
        ai: { available: false, avatar: { available: false } },
        submit: {
            error: null,
            isPending: false,
            run: vi.fn(),
            choiceIssues: [],
        },
        scoreStatus: { valid: true },
        reveal: {
            rolling: false,
            settled: new Set(),
            display: {},
            skip: vi.fn(),
        },
    }),
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));
vi.mock('@/components/choices/editor/ChoicesEditor', () => ({
    ChoicesEditor: () => null,
}));
vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: () => null,
}));
vi.mock('../AbilityScoresPicker', () => ({ AbilityScoresPicker: () => null }));
vi.mock('@/components/common/entity/EntityIcon', () => ({
    EntityIcon: () => null,
}));

const submit = () =>
    document.querySelector<HTMLButtonElement>('button[type="submit"]');

describe('PlayerDraftForm required selects', () => {
    afterEach(cleanup);

    it('no races: submit is disabled and the reason is shown', () => {
        state.races = { data: [], isSuccess: true };
        state.classes = undefined;
        render(<PlayerDraftForm campaignId="camp" />);

        expect(submit()?.disabled).toBe(true);
        expect(
            screen.getAllByText('characters.draft.noRaces').length
        ).toBeGreaterThan(0);
    });

    it('class not chosen: submit is disabled with a reason', () => {
        state.races = { data: [{ name: 'Elf' }], isSuccess: true };
        state.classes = { list: [{ id: 'c1', name: 'Mage' }], set: vi.fn() };
        render(<PlayerDraftForm campaignId="camp" />);

        expect(submit()?.disabled).toBe(true);
        expect(
            screen.getAllByText('characters.draft.classRequired').length
        ).toBeGreaterThan(0);
    });
});
