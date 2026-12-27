'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';

import { rulesShareKeys } from './keys';

import { getRulesPack } from '@/lib/api/rules-share';
import { useCampaignRules } from '@/lib/hooks/campaigns/rules/useCampaignRules';
import { useDebouncedValue } from '@/lib/hooks/common';
import { useText } from '@/lib/i18n/react/use-text';
import { downloadText } from '@/lib/utils/common/browser/download-text';
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { PackPick } from '@/lib/utils/rules/share/export';
import type { PackExport } from '@/lib/utils/rules/share/wire';

export type ExportKind = keyof PackPick;

const fileNameOf = ({ mechanics }: PackExport['pack']) => {
    const [only, second] = mechanics as { name: string }[];

    const slug =
        only && !second
            ? only.name
                  .toLowerCase()
                  .replace(/[^\p{L}\p{N}]+/gu, '-')
                  .replace(/^-+|-+$/g, '')
            : '';

    return `rules-${slug || 'mechanics'}.json`;
};

export function useRulesExport(campaignId: string) {
    const rules = useCampaignRules(campaignId);

    const text = useText();

    const t = useTranslations('rules.customMechanics');

    const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());

    const itemsOf = (kind: ExportKind) =>
        (kind === 'mechanics'
            ? (rules.data?.customMechanics.list ?? []).map((m) => ({
                  id: m.id,
                  name: text(mechanicLabel(m)) || t('newName'),
              }))
            : (rules.data?.scales.list ?? []).map((s) => ({
                  id: s.id,
                  name: text(scaleLabel(s)),
              }))
        ).map((item) => ({
            ...item,
            checked: !excluded.has(`${kind}:${item.id}`),
        }));

    const items = {
        mechanics: itemsOf('mechanics'),
        scales: itemsOf('scales'),
    };

    const all = [
        ...items.mechanics.map((i) => ({ ...i, key: `mechanics:${i.id}` })),
        ...items.scales.map((i) => ({ ...i, key: `scales:${i.id}` })),
    ];

    const ids = (kind: ExportKind) =>
        items[kind].filter((i) => i.checked).map((i) => i.id);

    const pick = { mechanics: ids('mechanics'), scales: ids('scales') };

    const wanted = JSON.stringify(pick);

    const settled = useDebouncedValue(wanted, 300);

    const asked = JSON.parse(settled) as PackPick;

    // an empty pick means "everything" to the route
    const some = asked.mechanics.length + asked.scales.length > 0;

    const file = useQuery({
        queryKey: rulesShareKeys.export(campaignId, asked),
        queryFn: () => getRulesPack(campaignId, asked),
        enabled: some,
        staleTime: 0,
        gcTime: 0,
        retry: false,
    });

    const picked = pick.mechanics.length + pick.scales.length > 0;

    const ready = picked && settled === wanted && !file.isFetching;

    const data = picked ? file.data : undefined;

    return {
        items,
        isLoading: rules.isLoading,
        isEmpty:
            !rules.isLoading &&
            items.mechanics.length + items.scales.length === 0,
        toggle: (kind: ExportKind, id: string) => {
            const key = `${kind}:${id}`;

            const next = new Set(excluded);

            if (!next.delete(key)) next.add(key);

            setExcluded(next);
        },
        anyChecked: all.some((i) => i.checked),
        toggleAll: () =>
            setExcluded(
                new Set(all.some((i) => i.checked) ? all.map((i) => i.key) : [])
            ),
        notes: {
            hidden: data?.hidden ?? [],
            skipped: data?.skipped.map((s) => s.name) ?? [],
            iconsDropped: data?.iconsDropped ?? [],
        },
        error: (rules.error ?? file.error)?.message ?? null,
        canDownload: ready && !!file.data,
        download: () => {
            if (!ready || !file.data) return;

            downloadText(
                fileNameOf(file.data.pack),
                JSON.stringify(file.data.pack, null, 2),
                'application/json'
            );
        },
    };
}
