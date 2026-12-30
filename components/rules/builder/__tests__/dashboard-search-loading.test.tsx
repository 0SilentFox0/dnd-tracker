// @vitest-environment happy-dom
import { Suspense } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { RulesDashboard } from '../RulesDashboard';

// the App Router flavour: the pages one, which vitest resolves, never suspends
vi.mock('next/dynamic', async () => ({
    default: (await import('next/dist/shared/lib/app-dynamic')).default,
}));
vi.mock('../RulesSearchResults', () => new Promise(() => {}));
vi.mock('../builder-context', () => ({
    useRulesBuilder: () => ({
        campaignId: 'c1',
        rules: { isDirty: false, reset: vi.fn() },
        views: [],
        labelOf: (key: string) => key,
    }),
}));
vi.mock('../InterfaceTile', () => ({ InterfaceTile: () => null }));
vi.mock('../LazyConflictSummary', () => ({ LazyConflictSummary: () => null }));
vi.mock('../RulesSaveBar', () => ({ RulesUnsavedStrip: () => null }));
vi.mock('../SimulatorButton', () => ({ SimulatorButton: () => null }));
vi.mock('@/components/rules/history/RulesHistoryDialog', () => ({
    RulesHistoryDialog: () => null,
}));
vi.mock('@/components/rules/presets/LazyPresetMenu', () => ({
    LazyPresetMenu: () => null,
}));

afterEach(cleanup);

it('keeps the search field while the results are still loading', () => {
    render(
        <Suspense fallback={<p>page hidden</p>}>
            <RulesDashboard />
        </Suspense>
    );

    const field = screen.getByRole<HTMLInputElement>('searchbox');

    field.focus();
    fireEvent.change(field, { target: { value: 'd' } });

    expect(screen.queryByText('page hidden')).toBeNull();
    expect(screen.getByRole('searchbox')).toBe(field);
    expect(field).toHaveFocus();
    expect(field.value).toBe('d');
    expect(screen.getByRole('status')).toBeTruthy();
});
