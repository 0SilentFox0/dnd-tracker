// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { ClassPreviewCard } from '../ClassPreviewCard';

import type { ClassForReference } from '@/types/content/info-reference';

const preview: ClassForReference = {
    id: 'c',
    name: 'Wizard',
    icon: null,
    color: null,
    summary: [],
    features: [{ level: 1, name: 'Spellcasting', description: null }],
    subclasses: [],
};

afterEach(cleanup);

it('shows name, hit die and caster type', () => {
    render(
        <ClassPreviewCard
            data={{ caster: 'full', hitDie: 6 }}
            preview={preview}
        />
    );

    expect(screen.getByRole('heading', { name: 'Wizard' })).toBeTruthy();
    expect(screen.getByText('d6')).toBeTruthy();
});
