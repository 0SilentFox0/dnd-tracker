// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { SystemDraftForm } from '../SystemDraftForm';
import type { DraftFormProps } from '../types';

const state = vi.hoisted(() => ({ ui: {} as Record<string, unknown> }));

vi.mock('../SystemGate', () => ({
    SystemGate: ({ children }: { children: ReactNode }) => children,
}));

vi.mock('../lookup', () => ({ systemUiOf: () => state.ui }));

afterEach(cleanup);

const show = () =>
    render(
        <SystemDraftForm
            system={{ key: 'plain' }}
            campaignId="c1"
            initial="generate"
            fallback={<p>default form</p>}
        />
    );

it('renders the form of the system with everything the page gave', () => {
    state.ui = {
        DraftForm: ({ campaignId, system, initial }: DraftFormProps) => (
            <p>{`${system.key} ${campaignId} ${initial}`}</p>
        ),
    };
    show();

    expect(screen.getByText('plain c1 generate')).toBeTruthy();
    expect(screen.queryByText('default form')).toBeNull();
});

it('falls back when the system has no form', () => {
    state.ui = {};
    show();

    expect(screen.getByText('default form')).toBeTruthy();
});
