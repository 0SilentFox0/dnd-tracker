'use client';

import { useEffect, useRef, useState } from 'react';

import { TerrainEntryEditor } from './TerrainEntryEditor';

import {
    type EntrySessionState,
    useTerrainEntryFlow,
    useTerrainEntrySession,
} from '@/lib/hooks/terrain-location';

function EntrySession({ session, end }: { session: EntrySessionState; end(): void }) {
    const entry = useTerrainEntryFlow(session.args);

    const { flow, open } = entry;

    const [settled, setSettled] = useState(false);

    const openRef = useRef(open);

    useEffect(() => {
        openRef.current = open;
    });

    useEffect(() => {
        void openRef.current(session.kind).finally(() => setSettled(true));
    }, [session.kind]);

    const isOpen = !!flow.editorProps || flow.dialog.open;

    useEffect(() => {
        if (settled && !isOpen && !flow.busy) end();
    }, [settled, isOpen, flow.busy, end]);

    return <TerrainEntryEditor entry={entry} />;
}

/** Renders the hosted terrain editor outside any panel or dialog. */
export function TerrainEntryOutlet() {
    const { session, end } = useTerrainEntrySession();

    return session ? <EntrySession key={session.key} session={session} end={end} /> : null;
}
