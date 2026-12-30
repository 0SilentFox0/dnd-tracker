// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConflictSummary } from '../ConflictSummary';

import type { RuleConflict } from '@/lib/utils/rules/conflicts/all';

let found: RuleConflict[] = [];

vi.mock('@/lib/hooks/mechanics', () => ({ useRuleConflicts: () => found }));
vi.mock('../builder-context', () => ({
    useRulesBuilder: () => ({
        form: {},
        active: { customMechanics: {}, actionBudgets: {} },
        hrefOf: (group: string, subgroup?: string) =>
            `/r/${group}?section=${subgroup}`,
    }),
}));

afterEach(cleanup);

describe('ConflictSummary', () => {
    it('draws nothing without conflicts', () => {
        found = [];

        const { container } = render(<ConflictSummary />);

        expect(container.innerHTML).toBe('');
    });

    it('unfolds into links to the sections', () => {
        found = [
            { section: 'scales', conflict: { code: 'unknownScale' } },
            { section: 'actionBudgets', conflict: { code: 'xpNotScaled' } },
            // its section is not part of this composition
            { section: 'magicLayers', conflict: { code: 'noRaise' } },
        ];

        render(<ConflictSummary />);

        const toggle = screen.getByRole('button');

        expect(toggle.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(toggle);

        expect(toggle.getAttribute('aria-expanded')).toBe('true');

        const hrefs = screen
            .getAllByRole('link')
            .map((a) => a.getAttribute('href'));

        expect(hrefs).toHaveLength(2);
        expect(hrefs[0]).toMatch(/^\/r\/.+&tab=scales$/);
        expect(hrefs[1]).not.toContain('tab=');
    });
});
