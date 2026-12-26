import { randomUUID } from 'node:crypto';

import type {
    Ailment,
    DowntimeState,
    Endeavour,
} from '@/systems/wfrpdowntime/rules/types';
import type { DowntimeSetInput } from '@/systems/wfrpdowntime/server/schemas';

export const endeavourList = (input: DowntimeSetInput): Endeavour[] =>
    input.endeavours ?? (input.endeavour ? [input.endeavour] : []);

export const tendPatientIds = (list: Endeavour[]) => [
    ...new Set(
        list.flatMap((e) => (e.kind === 'tend' ? e.params.patientId : []))
    ),
];

export function nextDowntimeState(
    prev: DowntimeState,
    input: DowntimeSetInput,
    list: Endeavour[],
    canon: boolean
): DowntimeState {
    const keeps =
        input.endeavour === undefined && input.endeavours === undefined;

    const { endeavour: _old, endeavours: _oldList, ...rest } = prev;

    const known = new Set(prev.ailments.map((a) => a.id));

    // ids are given here: an unknown one was healed or removed while the draft was open
    const ailments: Ailment[] = input.ailments
        ? input.ailments
              .filter((a) => !a.id || known.has(a.id))
              .map((a) => ({ ...a, id: a.id ?? randomUUID() }))
        : prev.ailments;

    const endeavour = list[0];

    if (keeps) return { ...prev, ailments };

    return {
        ...rest,
        ...(endeavour ? { endeavour } : {}),
        ...(canon && list.length ? { endeavours: list } : {}),
        ailments,
    };
}
