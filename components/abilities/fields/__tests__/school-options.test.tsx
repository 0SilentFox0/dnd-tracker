// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { SpellSchoolField } from '@/components/abilities/fields/SpellSchoolField';

vi.mock('@/lib/hooks/spells', () => ({
    useSpellGroups: () => ({ data: [{ id: 'school-id-1', name: 'Chaos' }] }),
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({ options }: { options: { value: string }[] }) => (
        <p>{options.map((o) => o.value).join('|')}</p>
    ),
}));

const mount = (value: string) =>
    render(
        <AbilityEditorProvider value={{ campaignId: 'c1', errorsByPath: {} }}>
            <SpellSchoolField
                id="school"
                value={value}
                onChange={vi.fn()}
                meta={{ name: 'school', input: 'text', label: 'School' }}
            />
        </AbilityEditorProvider>
    );

afterEach(cleanup);

describe('SpellSchoolField options', () => {
    it('lists each school once', () => {
        mount('school-id-1');

        expect(screen.getByText('school-id-1')).toBeInTheDocument();
    });

    it('keeps a name stored by an older ability selectable', () => {
        mount('Chaos');

        expect(screen.getByText('school-id-1|Chaos')).toBeInTheDocument();
    });
});
