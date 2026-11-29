import { randomUUID } from 'node:crypto';

import type { Endeavour } from '@/systems/wfrp/rules/downtime/types';
import type {
    Ailment,
    DowntimeState,
} from '@/systems/wfrp/rules/downtime/types';
import type { DowntimeSetInput } from '@/systems/wfrp/server/downtime-schemas';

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
    const { endeavour: _old, endeavours: _oldList, ...rest } = prev;

    const ailments: Ailment[] = input.ailments
        ? input.ailments.map((a) => ({ ...a, id: a.id ?? randomUUID() }))
        : prev.ailments;

    const endeavour = list[0];

    return {
        ...rest,
        ...(endeavour ? { endeavour } : {}),
        ...(canon && list.length ? { endeavours: list } : {}),
        ailments,
    };
}
