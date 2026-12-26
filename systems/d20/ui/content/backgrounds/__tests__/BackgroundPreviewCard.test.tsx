// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { BackgroundPreviewCard } from '../BackgroundPreviewCard';

import type { BackgroundFormData } from '@/systems/d20/types/backgrounds';

const data: BackgroundFormData = {
    name: 'Sage',
    icon: null,
    description: 'Studied lore',
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
};

afterEach(cleanup);

it('shows name, description and origin feat', () => {
    render(<BackgroundPreviewCard data={data} originName="Magic Initiate" />);

    expect(screen.getByRole('heading', { name: 'Sage' })).toBeTruthy();
    expect(screen.getByText('Studied lore')).toBeTruthy();
    expect(screen.getByText(/Magic Initiate/)).toBeTruthy();
});
