'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import { useQuery } from '@tanstack/react-query';

import { getTemplates } from '@/lib/api/templates';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import {
    DEFAULT_TEMPLATE_KEY,
    isCanonicalTemplate,
    templateDisplayName,
    templateKeyOf,
} from '@/lib/utils/templates/registry';
import type { TemplateSelection } from '@/types/campaign/campaigns';

export function useTemplates() {
    return useQuery({
        queryKey: campaignKeys.templates(),
        queryFn: getTemplates,
        staleTime: REFERENCE_STALE_MS,
    });
}

export function useTemplateSelection() {
    const templates = useTemplates();

    const uiLocale = useLocale();

    const [chosen, setChosen] = useState<TemplateSelection | null>(null);

    const all = [
        ...(templates.data?.official ?? []),
        ...(templates.data?.mine ?? []),
    ];

    const selection = chosen ?? {
        templateId:
            templates.data?.official.find(
                (t) => templateKeyOf(t) === DEFAULT_TEMPLATE_KEY
            )?.id ?? null,
    };

    const name =
        selection.file?.name.replace(/\.json$/i, '') ??
        (() => {
            const tpl = all.find((t) => t.id === selection.templateId);

            return tpl && templateDisplayName(tpl, uiLocale);
        })();

    const setSelection = (next: TemplateSelection) => {
        if (next.file) return setChosen({ file: next.file });

        const source = all.find((t) => t.id === next.templateId);

        setChosen({
            templateId: next.templateId,
            ...(source && isCanonicalTemplate(source)
                ? {
                      contentLocale:
                          next.contentLocale ??
                          (uiLocale === 'uk' ? 'uk' : 'en'),
                  }
                : {}),
        });
    };

    const system = all.find((t) => t.id === selection.templateId)?.system;

    return {
        selection,
        setSelection,
        name,
        system,
        isLoading: templates.isLoading,
    };
}
