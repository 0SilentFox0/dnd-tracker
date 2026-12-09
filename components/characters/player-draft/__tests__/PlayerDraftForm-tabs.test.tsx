// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlayerDraftForm } from '../PlayerDraftForm';

import '@/lib/test/install-systems';

const state = vi.hoisted(() => ({
    refs: { ready: false, race: undefined as unknown },
    choiceIssues: [] as unknown[],
    error: null as string | null,
    scoresValid: true,
    values: { name: 'A', race: 'Elf', class: 'x', classId: 'c1' },
}));

vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ system: undefined }),
}));
vi.mock('@/lib/hooks/races', () => ({
    useRaces: () => ({ data: [{ name: 'Elf' }], isSuccess: true }),
}));
vi.mock('@/lib/hooks/characters', async () => ({
    ...(await vi.importActual<object>('@/lib/hooks/characters/useDraftTabs')),
    useAlignmentLabel: () => (value: string | null | undefined) => value ?? '',
    useArchetypeOptions: () => ({ options: [] }),
    useChoiceRefs: () => state.refs,
    useSkillLedger: () => ({ view: null }),
    usePlayerDraftForm: () => ({
        form: {
            values: state.values,
            set: vi.fn(),
            setArchetype: vi.fn(),
            classes: { list: [{ id: 'c1', name: 'Mage' }], set: vi.fn() },
        },
        choices: { enabled: true },
        generate: {},
        ai: { available: false, avatar: { available: false } },
        submit: {
            error: state.error,
            isPending: false,
            run: vi.fn(),
            choiceIssues: state.choiceIssues,
        },
        scoreStatus: { valid: state.scoresValid },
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
    ChoicesEditor: () => <div>choices-editor</div>,
}));
vi.mock('@/components/common/fields/ImageUpload', () => ({
    ImageUpload: () => null,
}));
vi.mock('../AbilityScoresPicker', () => ({
    AbilityScoresPicker: () => <div>scores-picker</div>,
}));
vi.mock('@/components/common/entity/EntityIcon', () => ({
    EntityIcon: () => null,
}));

const tab = (name: string) =>
    screen.queryByRole('tab', { name: new RegExp(`characters.draft.tabs.${name}`) });

describe('PlayerDraftForm tabs', () => {
    afterEach(() => {
        cleanup();
        state.refs = { ready: false, race: undefined };
        state.choiceIssues = [];
        state.error = null;
        state.scoresValid = true;
        state.values = { name: 'A', race: 'Elf', class: 'x', classId: 'c1' };
    });

    it('simple form has no choices or skills tabs', () => {
        render(<PlayerDraftForm campaignId="camp" />);

        expect(tab('basic')).not.toBeNull();
        expect(tab('scores')).not.toBeNull();
        expect(tab('story')).not.toBeNull();
        expect(tab('choices')).toBeNull();
        expect(tab('skills')).toBeNull();
    });

    it('no choices tab until the race has choices or a class is picked', () => {
        state.refs = { ready: true, race: {} };
        state.values = { ...state.values, classId: '' };

        const { rerender } = render(<PlayerDraftForm campaignId="camp" />);

        expect(tab('choices')).toBeNull();

        state.values = { ...state.values, classId: 'c1' };
        rerender(<PlayerDraftForm campaignId="camp" />);

        expect(tab('choices')).not.toBeNull();
    });

    it('Next walks the tabs and the last one has none; submit stays reachable', () => {
        state.refs = { ready: true, race: {} };
        render(<PlayerDraftForm campaignId="camp" />);

        expect(tab('choices')).not.toBeNull();

        const next = () =>
            screen.getAllByRole('button', { name: 'characters.draft.next' });

        expect(tab('basic')?.getAttribute('data-state')).toBe('active');
        fireEvent.click(next()[0]);
        expect(tab('scores')?.getAttribute('data-state')).toBe('active');
        fireEvent.click(next()[0]);
        expect(tab('choices')?.getAttribute('data-state')).toBe('active');
        fireEvent.click(next()[0]);
        expect(tab('story')?.getAttribute('data-state')).toBe('active');
        expect(
            document.querySelector<HTMLButtonElement>('button[type="submit"]')
                ?.disabled
        ).toBe(false);
    });

    it('marks the tab with a problem', () => {
        state.scoresValid = false;
        render(<PlayerDraftForm campaignId="camp" />);

        expect(tab('scores')?.querySelector('[data-invalid-dot]')).not.toBeNull();
        expect(tab('basic')?.querySelector('[data-invalid-dot]')).toBeNull();
    });

    it('a failed submit jumps to the first tab with an error', () => {
        state.refs = { ready: true, race: {} };

        const { rerender } = render(<PlayerDraftForm campaignId="camp" />);

        state.choiceIssues = [{ path: 'raceChoices.x' }];
        state.error = 'incomplete';
        rerender(<PlayerDraftForm campaignId="camp" />);

        expect(tab('choices')?.getAttribute('data-state')).toBe('active');
    });
});
