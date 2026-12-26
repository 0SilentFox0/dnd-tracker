'use client';

import { useState } from 'react';

import { useWorldSessions } from './useWorldSessions';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import type { WorldSession } from '@/types/campaign/world';

interface Args {
    campaignId: string;
    session?: WorldSession;
    onDone(): void;
}

export function useSessionForm({ campaignId, session, onDone }: Args) {
    const { list, start, update } = useWorldSessions(campaignId);

    const [name, setName] = useState(session?.name ?? '');

    const [description, setDescription] = useState(session?.description ?? '');

    const [color, setColor] = useState(
        session?.color ??
            WORLD_SESSION_COLORS[
                (list.data?.length ?? 0) % WORLD_SESSION_COLORS.length
            ]
    );

    const busy = start.isPending || update.isPending;

    const canSubmit = name.trim().length > 0 && !busy;

    const submit = async () => {
        if (!canSubmit) return;

        const data = {
            name: name.trim(),
            description: description.trim(),
            color,
        };

        const ok = session
            ? await update.mutateOk({ id: session.id, data })
            : await start.mutateOk({
                  ...data,
                  description: data.description || undefined,
              });

        if (ok) onDone();
    };

    return {
        dirty:
            name !== (session?.name ?? '') ||
            description !== (session?.description ?? ''),
        fields: { name, description, color, setName, setDescription, setColor },
        canSubmit,
        busy,
        submit,
    };
}
