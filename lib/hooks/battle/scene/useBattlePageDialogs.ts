'use client';

import { useState } from 'react';

import type { BattleParticipant } from '@/types/battle';

export interface OpenableDialog {
    open: boolean;
    setOpen(open: boolean): void;
    show(): void;
}

export interface BattlePageDialogs {
    log: OpenableDialog;
    addParticipant: OpenableDialog & {
        defaultReserved: boolean;
        showReserved(): void;
    };
    hp: {
        target: BattleParticipant | null;
        show(participant: BattleParticipant | null): void;
        close(): void;
    };
}

function useOpenable(): OpenableDialog {
    const [open, setOpen] = useState(false);

    return { open, setOpen, show: () => setOpen(true) };
}

export function useBattlePageDialogs(): BattlePageDialogs {
    const log = useOpenable();

    const addParticipantBase = useOpenable();

    const [defaultReserved, setDefaultReserved] = useState(false);

    const addParticipant = {
        ...addParticipantBase,
        defaultReserved,
        show: () => {
            setDefaultReserved(false);
            addParticipantBase.show();
        },
        showReserved: () => {
            setDefaultReserved(true);
            addParticipantBase.show();
        },
    };

    const [target, setTarget] = useState<BattleParticipant | null>(null);

    return {
        log,
        addParticipant,
        hp: { target, show: setTarget, close: () => setTarget(null) },
    };
}
