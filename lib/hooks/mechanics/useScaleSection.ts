'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useText } from '@/lib/i18n/react/use-text';
import { scaleConflicts } from '@/lib/utils/rules/scales/conflicts';
import type { ReadyScaleId } from '@/lib/utils/rules/scales/ready/ids';
import {
    addReadyScale,
    isScaleModified,
    offeredReadyScales,
    restoreScale,
} from '@/lib/utils/rules/scales/ready/section';
import {
    MAX_SCALES,
    ownScales,
    type Scale,
    scaleLabel,
    ScaleSchema,
} from '@/lib/utils/rules/scales/schema';
import {
    buildStarter,
    SCALE_STARTER_IDS,
    type ScaleStarterId,
} from '@/lib/utils/rules/scales/starters';

export function useScaleSection(form: RulesFormState) {
    const t = useTranslations('rulesBuilder.scales');

    const text = useText();

    const section = form.data.scales;

    const { list } = section;

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const own = ownScales(list);

    const ready = list.filter((s) => s.ready);

    const selected =
        list.find((s) => s.id === selectedId) ?? own[0] ?? ready[0] ?? null;

    const canAdd = own.length < MAX_SCALES;

    const set = (next: Scale[]) =>
        form.set('scales', { ...section, list: next });

    const actions = {
        select: (id: string) => setSelectedId(id),
        /** The scale comes with its mechanics */
        addReady: (id: ReadyScaleId) => {
            const next = addReadyScale(form.data, id);

            form.set('scales', next.scales);
            form.set('customMechanics', next.customMechanics);
            setSelectedId(
                next.scales.list.find((s) => s.ready === id)?.id ?? null
            );
        },
        restore: (scale: Scale) =>
            set(
                list.map((s) =>
                    s.id === scale.id ? restoreScale(s, form.data) : s
                )
            ),
        add: (starter: ScaleStarterId) => {
            if (!canAdd) return;

            const added = buildStarter(
                starter,
                (key) => t(key),
                new Set(list.map((s) => s.id))
            );

            set([...list, added]);
            setSelectedId(added.id);
        },
        update: (next: Scale) =>
            set(list.map((s) => (s.id === next.id ? next : s))),
        toggle: (scale: Scale) =>
            set(
                list.map((s) =>
                    s.id === scale.id ? { ...s, enabled: !s.enabled } : s
                )
            ),
        remove: (id: string) => {
            const index = list.findIndex((s) => s.id === id);

            const rest = list.filter((s) => s.id !== id);

            setSelectedId(rest[Math.min(index, rest.length - 1)]?.id ?? null);
            set(rest);
        },
    };

    return {
        own,
        ready,
        offered: offeredReadyScales(form.data),
        isModified: (s: Scale) => isScaleModified(s, form.data),
        selected,
        canAdd,
        limit: MAX_SCALES,
        starters: SCALE_STARTER_IDS,
        conflicts: scaleConflicts(form.data),
        nameOf: (s: Scale) => text(scaleLabel(s)),
        /** Why the rules will not save the scale; only issues with message keys, fields show the rest */
        issuesOf: (s: Scale) =>
            ScaleSchema.safeParse(s).error?.issues.filter((i) =>
                /^\w+(\.\w+)+$/.test(i.message)
            ) ?? [],
        actions,
    };
}

export type ScaleSectionState = ReturnType<typeof useScaleSection>;
