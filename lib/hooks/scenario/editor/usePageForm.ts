'use client';

import { useEffect, useState } from 'react';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { LegendEntry, ScenarioPage } from '@/types/campaign/scenario';

const valuesOf = (page: ScenarioPage) => ({
    title: page.title,
    subtitle: page.subtitle ?? '',
    arc: page.arc ?? '',
    status: page.status,
    characterId: page.characterId ?? '',
});

type Values = ReturnType<typeof valuesOf>;

// what a save would send
const fingerprint = (values: Values, legend: LegendEntry[]) =>
    JSON.stringify([
        {
            ...values,
            title: values.title.trim(),
            subtitle: values.subtitle.trim(),
            arc: values.arc.trim(),
        },
        legend.filter((i) => i.label.trim()),
    ]);

type Snapshot = { values: Values; legend: LegendEntry[] };

type FormState = Snapshot & { base: Snapshot };

/** Unsaved fields, kept by the edit session across an editor remount. */
export type FormCarry = {
    get: () => FormState | null;
    set: (form: FormState | null) => void;
};

export function createFormCarry(): FormCarry {
    let kept: FormState | null = null;

    return {
        get: () => kept,
        set: (form) => {
            kept = form;
        },
    };
}

// a field follows the server only when the server changed it
function follow(form: FormState, server: Snapshot): FormState {
    const values = Object.fromEntries(
        (Object.keys(server.values) as (keyof Values)[]).map((key) => [
            key,
            jsonEqual(server.values[key], form.base.values[key])
                ? form.values[key]
                : server.values[key],
        ])
    ) as Values;

    return {
        base: server,
        values,
        legend: jsonEqual(server.legend, form.base.legend)
            ? form.legend
            : server.legend,
    };
}

/** Held by the editor: the inspector unmounts with its drawer. */
export function usePageForm(
    page: ScenarioPage,
    legend: LegendEntry[],
    carry?: FormCarry
) {
    const server: Snapshot = { values: valuesOf(page), legend };

    const [form, setForm] = useState<FormState>(() => {
        const kept = carry?.get();

        return kept ? follow(kept, server) : { base: server, ...server };
    });

    if (!jsonEqual(server, form.base)) setForm(follow(form, server));

    useEffect(() => {
        carry?.set(form);
    }, [carry, form]);

    const { values, legend: items } = form;

    const setItems = (next: (items: LegendEntry[]) => LegendEntry[]) =>
        setForm((f) => ({ ...f, legend: next(f.legend) }));

    return {
        values,
        set: <K extends keyof Values>(key: K, value: Values[K]) =>
            setForm((f) => ({ ...f, values: { ...f.values, [key]: value } })),
        legend: {
            items,
            add: (entry: LegendEntry) => setItems((l) => [...l, entry]),
            patch: (at: number, patch: Partial<LegendEntry>) =>
                setItems((l) =>
                    l.map((x, i) => (i === at ? { ...x, ...patch } : x))
                ),
            remove: (at: number) =>
                setItems((l) => l.filter((_, i) => i !== at)),
        },
        dirty: fingerprint(values, items) !== fingerprint(valuesOf(page), legend),
    };
}

export type PageForm = ReturnType<typeof usePageForm>;
