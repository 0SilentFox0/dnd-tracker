'use client';

import type { useDowntime } from './useDowntime';

import { useKeptDraft } from '@/lib/hooks/common';
import type {
    Ailment,
    Endeavour,
} from '@/systems/wfrpdowntime/rules/types';

type Draft = {
    endeavour?: Endeavour;
    endeavours?: Endeavour[];
    ailments?: (Omit<Ailment, 'id'> & { id?: string })[];
};

export function useDowntimeDraft(save: ReturnType<typeof useDowntime>) {
    const [draft, setDraft] = useKeptDraft<Draft>('downtime', {}, (d) =>
        Object.values(d).some((part) => part !== undefined)
    );

    const send = (
        body: {
            endeavour?: Endeavour | null;
            endeavours?: Endeavour[];
            ailments?: Draft['ailments'];
        },
        covered: (keyof Draft)[] = ['endeavour', 'endeavours', 'ailments']
    ) => {
        const sent = draft;

        // a part edited again while the save was on its way stays a draft
        void save.mutateOk(body).then(
            (ok) =>
                ok &&
                setDraft((d) => {
                    const left = { ...d };

                    for (const part of covered)
                        if (left[part] === sent[part]) delete left[part];

                    return left;
                })
        );
    };

    return { draft, setDraft, send };
}
