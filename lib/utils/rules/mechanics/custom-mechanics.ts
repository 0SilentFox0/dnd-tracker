import { z } from 'zod';

import { READY_MECHANIC_IDS, type ReadyMechanicId } from './ready/ids';
import { isForbiddenInMechanic } from './mechanic-fields';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';
import type { LogLine } from '@/types/text';

export const MAX_MECHANICS = 30;

export const CustomMechanicSchema = z
    .object({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        /** Empty only for a ready mechanic nobody renamed */
        name: z.string().trim().max(60),
        ready: z.enum(READY_MECHANIC_IDS).optional().catch(undefined),
        enabled: z.boolean(),
        appliesTo: z.enum(['all', 'heroes', 'units']),
        /** Absent: shown in the rule book */
        inBook: z.literal(false).optional(),
        playerNote: z.string().trim().max(600).optional(),
        ability: AbilitySchema,
    })
    .superRefine((m, ctx) => {
        if (!m.name && !m.ready)
            ctx.addIssue({ code: 'custom', path: ['name'], message: 'required' });

        if (isForbiddenInMechanic(m.ability))
            ctx.addIssue({
                code: 'custom',
                path: ['ability'],
                message: 'rules.validation.mechanicField',
            });
    });

export type CustomMechanic = z.output<typeof CustomMechanicSchema>;

export const readyNameRef = (ready: ReadyMechanicId) =>
    textRef(`rules.readyMechanics.${ready}.name`);

/** The name to show; an unnamed ready mechanic is translated where it is rendered */
export function mechanicLabel({
    name,
    ready,
}: Pick<CustomMechanic, 'name' | 'ready'>): LogLine {
    return name || !ready ? name : readyNameRef(ready);
}

/** The DM's own mechanics, the only ones `MAX_MECHANICS` counts */
export const ownMechanics = <T extends { ready?: string }>(
    list: readonly T[]
): T[] => list.filter((m) => !m.ready);

export function withFreshId(
    m: CustomMechanic,
    taken: ReadonlySet<string>
): CustomMechanic {
    let id = m.id;

    for (let n = 2; taken.has(id); n++) id = `${m.id.slice(0, 37)}-${n}`;

    return id === m.id ? m : { ...m, id, ability: { ...m.ability, id } };
}

/** Keeps the valid entries of a stored list, the first of each id and origin mark; `undefined` when it is not a list */
export function salvageMechanics(raw: unknown): CustomMechanic[] | undefined {
    if (!Array.isArray(raw)) return undefined;

    const byKey = new Map<string, CustomMechanic>();

    const ids = new Set<string>();

    let own = 0;

    for (const entry of raw) {
        const parsed = CustomMechanicSchema.safeParse(entry);

        if (!parsed.success || ids.has(parsed.data.id)) continue;

        const { id, ready } = parsed.data;

        const key = ready ? `ready:${ready}` : `own:${id}`;

        if (byKey.has(key) || (!ready && ++own > MAX_MECHANICS)) continue;

        ids.add(id);
        byKey.set(key, parsed.data);
    }

    return [...byKey.values()];
}

export function salvageSeeded(raw: unknown) {
    if (!Array.isArray(raw)) return undefined;

    return READY_MECHANIC_IDS.filter((id) => raw.includes(id));
}
