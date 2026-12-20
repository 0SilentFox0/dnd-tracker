// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerrainEntryHostProvider, useTerrainEntryHost, useTerrainEntrySession } from '../TerrainEntryHost';

const args = { mode: 'world' as const, campaignId: 'c', defaultName: 'n' };

let mounts = 0;

function Session() {
    const { session, end } = useTerrainEntrySession();

    if (!session) return null;

    return <Mounted kind={session.kind} end={end} />;
}

function Mounted({ kind, end }: { kind: string; end(): void }) {
    useState(() => {
        mounts += 1;
    });

    return (
        <button type="button" onClick={end}>
            session:{kind}
        </button>
    );
}

function Starter() {
    const host = useTerrainEntryHost();

    return (
        <>
            <button type="button" onClick={() => host.start(args, 'paint')}>
                paint
            </button>
            <button type="button" onClick={() => host.start(args, 'generate')}>
                generate
            </button>
            <span>{host.active ? 'active' : 'idle'}</span>
        </>
    );
}

function Page() {
    const [panel, setPanel] = useState(true);

    return (
        <TerrainEntryHostProvider>
            <button type="button" onClick={() => setPanel(false)}>
                close-panel
            </button>
            {panel && <Starter />}
            <Session />
        </TerrainEntryHostProvider>
    );
}

afterEach(() => {
    cleanup();
    mounts = 0;
    vi.clearAllMocks();
});

describe('TerrainEntryHost', () => {
    it('keeps the session mounted after the panel that started it unmounts', () => {
        render(<Page />);

        fireEvent.click(screen.getByText('paint'));

        expect(screen.getByText('session:paint')).toBeInTheDocument();

        fireEvent.click(screen.getByText('close-panel'));

        expect(screen.getByText('session:paint')).toBeInTheDocument();
        expect(mounts).toBe(1);
    });

    it('is inactive again after the session ends', () => {
        render(<Page />);

        fireEvent.click(screen.getByText('paint'));

        expect(screen.getByText('active')).toBeInTheDocument();

        act(() => screen.getByText('session:paint').click());

        expect(screen.getByText('idle')).toBeInTheDocument();
        expect(screen.queryByText('session:paint')).toBeNull();
    });

    it('ignores a second start while active', () => {
        render(<Page />);

        fireEvent.click(screen.getByText('paint'));
        fireEvent.click(screen.getByText('generate'));

        expect(screen.getByText('session:paint')).toBeInTheDocument();
        expect(screen.queryByText('session:generate')).toBeNull();
        expect(mounts).toBe(1);
    });
});
