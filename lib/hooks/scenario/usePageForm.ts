'use client';

import { useState } from 'react';

import type { LegendEntry, ScenarioPage } from '@/types/scenario';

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

/** Held by the editor: the inspector unmounts with its drawer. */
export function usePageForm(page: ScenarioPage, legend: LegendEntry[]) {
    const [values, setValues] = useState(() => valuesOf(page));

    const [items, setItems] = useState<LegendEntry[]>(legend);

    // a restored version or an applied proposal must not be overwritten by stale fields
    const source = JSON.stringify([valuesOf(page), legend]);

    const [seen, setSeen] = useState(source);

    if (source !== seen) {
        setSeen(source);
        setValues(valuesOf(page));
        setItems(legend);
    }

    return {
        values,
        set: <K extends keyof Values>(key: K, value: Values[K]) =>
            setValues((f) => ({ ...f, [key]: value })),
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
