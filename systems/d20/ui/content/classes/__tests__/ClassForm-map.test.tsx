// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { makeClass } from '@/lib/utils/characters/classes/__tests__/class-fixtures';
import { ClassForm } from '@/systems/d20/ui/content/classes/ClassForm';
import { SubclassesEditor } from '@/systems/d20/ui/content/classes/SubclassesEditor';

vi.mock('@/systems/d20/hooks/classes/useClassForm', async () => {
    return {
        useClassForm: (_c: string, _id: string, initial: unknown) => {
            const [data, set] = useState(initial);

            return {
                form: { data, set },
                abilities: { setErrors: () => {}, valid: true, errors: [] },
                actions: { submit: () => {}, cancel: () => {} },
                status: { isSaving: false },
            };
        },
    };
});

vi.mock('@/components/content-import/shared/SourceNotes', () => ({
    SourceNotes: () => null,
}));

vi.mock('@/systems/d20/ui/content/classes/ClassBasicsTab', () => ({
    ClassBasicsTab: () => <div>basics</div>,
}));
vi.mock('@/systems/d20/ui/content/classes/ClassFeaturesEditor', () => ({
    ClassFeaturesEditor: () => <div>features-editor</div>,
}));

const cls = makeClass({
    id: 'f',
    features: [{ level: 1, abilities: [], choices: [] }],
    subclassLevel: 3,
});

describe('ClassForm map tab', () => {
    afterEach(cleanup);

    it('opens on the map and a base cell click switches to features', () => {
        render(<ClassForm campaignId="c" gameClass={cls} />);

        expect(screen.getAllByRole('row')).toHaveLength(21);

        fireEvent.click(screen.getAllByTestId('base-1')[0]);

        expect(screen.getByText('features-editor')).toBeVisible();
    });

    it('shows the SRD hint in the subclasses editor', () => {
        render(
            <SubclassesEditor
                campaignId="c"
                form={{ data: cls, set: () => {} }}
            />
        );

        expect(
            screen.getByText('classes.subclasses.srdNote')
        ).toBeInTheDocument();
    });
});
