'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { RulesFormState } from '@/lib/hooks/campaigns';
import {
    type CustomMechanic,
    CustomMechanicSchema,
    MAX_MECHANICS,
} from '@/lib/utils/rules/custom-mechanics';
import { mechanicConflicts } from '@/lib/utils/rules/mechanic-conflicts';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanic-templates';

function withFreshId(m: CustomMechanic, taken: ReadonlySet<string>) {
    let id = m.id;

    for (let n = 2; taken.has(id); n++) id = `${m.id.slice(0, 37)}-${n}`;

    return id === m.id ? m : { ...m, id, ability: { ...m.ability, id } };
}

/** Why the rules will not save the mechanic, as message keys; fields show their own errors, so only keys count */
const issuesOf = (m: CustomMechanic): string[] => [
    ...new Set(
        CustomMechanicSchema.safeParse(m)
            .error?.issues.map((i) => i.message)
            .filter((message) => /^\w+(\.\w+)+$/.test(message))
    ),
];

export function useCustomMechanics(form: RulesFormState) {
    const t = useTranslations('rules.customMechanics');

    const section = form.data.customMechanics;

    const { list } = section;

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const selected = list.find((m) => m.id === selectedId) ?? list[0] ?? null;

    const set = (next: CustomMechanic[]) =>
        form.set('customMechanics', { ...section, list: next });

    const actions = {
        select: (id: string) => setSelectedId(id),
        add: (templateId: string) => {
            const template = MECHANIC_TEMPLATES.find(
                (x) => x.id === templateId
            );

            if (!template || list.length >= MAX_MECHANICS) return;

            const name =
                template.id === 'blank'
                    ? t('newName')
                    : t(`templates.${template.id}`);

            const added = withFreshId(
                template.build(name, form.data),
                new Set(list.map((m) => m.id))
            );

            set([...list, added]);
            setSelectedId(added.id);
        },
        update: (next: CustomMechanic) =>
            set(list.map((m) => (m.id === next.id ? next : m))),
        remove: (id: string) => {
            const index = list.findIndex((m) => m.id === id);

            const rest = list.filter((m) => m.id !== id);

            setSelectedId(rest[Math.min(index, rest.length - 1)]?.id ?? null);
            set(rest);
        },
        toggle: (id: string) =>
            set(
                list.map((m) =>
                    m.id === id ? { ...m, enabled: !m.enabled } : m
                )
            ),
    };

    return {
        list,
        selected,
        conflicts: mechanicConflicts(form.data),
        issuesOf,
        canAdd: list.length < MAX_MECHANICS,
        templates: MECHANIC_TEMPLATES.map((x) => x.id),
        actions,
    };
}
