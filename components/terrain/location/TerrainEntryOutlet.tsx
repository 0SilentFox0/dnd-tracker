'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { TerrainEntryEditor } from './TerrainEntryEditor';

import { useOptionalNotify } from '@/lib/hooks/common';
import {
    type EntrySessionState,
    useTerrainEntryFlow,
    useTerrainEntrySession,
} from '@/lib/hooks/terrain-location';

function EntrySession({
    session,
    end,
}: {
    session: EntrySessionState;
    end(): void;
}) {
    const entry = useTerrainEntryFlow(session.args);

    const { flow, open } = entry;

    const [settled, setSettled] = useState(false);

    const ts = useTranslations('common.states');

    const notify = useOptionalNotify();

    const openRef = useRef(open);

    const notifyRef = useRef(() => notify(ts('error')));

    const started = useRef(false);

    useEffect(() => {
        openRef.current = open;
        notifyRef.current = () => notify(ts('error'));
    });

    useEffect(() => {
        if (started.current) return;

        started.current = true;

        openRef
            .current(session.kind)
            .catch(() => notifyRef.current())
            .finally(() => setSettled(true));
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

    return session ? (
        <EntrySession key={session.key} session={session} end={end} />
    ) : null;
}
