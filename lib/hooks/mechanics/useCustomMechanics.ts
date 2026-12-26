'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { RulesFormState } from '@/lib/hooks/campaigns';
import {
    type CustomMechanic,
    CustomMechanicSchema,
    MAX_MECHANICS,
    ownMechanics,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { mechanicConflicts } from '@/lib/utils/rules/mechanics/mechanic-conflicts';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanics/mechanic-templates';
import {
    readyEntries,
    restoreReady,
    toOwnCopy,
    upsertMechanic,
} from '@/lib/utils/rules/mechanics/ready/section';

/** Why the rules will not save the mechanic; fields show their own errors, so only issues with message keys count */
const issuesOf = (m: CustomMechanic) =>
    CustomMechanicSchema.safeParse(m).error?.issues.filter((i) =>
        /^\w+(\.\w+)+$/.test(i.message)
    ) ?? [];

export function useCustomMechanics(form: RulesFormState) {
    const t = useTranslations('rules');

    const section = form.data.customMechanics;

    const { list } = section;

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const ready = readyEntries(form.data);

    const own = ownMechanics(list);

    const shown = [...own, ...ready.map((entry) => entry.mechanic)];

    // an unused ready one opens only on request
    const selected =
        shown.find((m) => m.id === selectedId) ?? own[0] ?? list[0] ?? null;

    const canAdd = own.length < MAX_MECHANICS;

    const set = (next: CustomMechanic[]) =>
        form.set('customMechanics', { ...section, list: next });

    const put = (next: CustomMechanic) =>
        form.set('customMechanics', upsertMechanic(section, next));

    const nameOf = (m: CustomMechanic) =>
        m.name || (m.ready ? t(`readyMechanics.${m.ready}.name`) : '');

    const addOwn = (added: CustomMechanic) => {
        set([...list, added]);
        setSelectedId(added.id);
    };

    const actions = {
        select: (id: string) => setSelectedId(id),
        add: (templateId: string) => {
            const template = MECHANIC_TEMPLATES.find(
                (x) => x.id === templateId
            );

            if (!template || !canAdd) return;

            const name =
                template.id === 'blank'
                    ? t('customMechanics.newName')
                    : t(`customMechanics.templates.${template.id}`);

            addOwn(
                withFreshId(
                    template.build(name, form.data),
                    new Set(shown.map((m) => m.id))
                )
            );
        },
        /** Switched off: next to its source it would act twice */
        copy: (source: CustomMechanic) => {
            if (!canAdd) return;

            const copy = toOwnCopy(source, nameOf(source), shown);

            addOwn({ ...copy, enabled: false });
        },
        restore: (m: CustomMechanic) => put(restoreReady(m, form.data)),
        update: put,
        remove: (id: string) => {
            const index = own.findIndex((m) => m.id === id);

            const rest = own.filter((m) => m.id !== id);

            setSelectedId(rest[Math.min(index, rest.length - 1)]?.id ?? null);
            set(list.filter((m) => m.id !== id));
        },
        toggle: (m: CustomMechanic) => put({ ...m, enabled: !m.enabled }),
    };

    return {
        ready,
        own,
        selected,
        conflicts: mechanicConflicts(form.data),
        issuesOf,
        nameOf,
        canAdd,
        templates: MECHANIC_TEMPLATES.filter(
            (x) => x.offered?.(form.data) ?? true
        ).map((x) => x.id),
        actions,
    };
}
