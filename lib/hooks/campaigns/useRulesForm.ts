'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useCampaignRules, useUpdateCampaignRules } from './useCampaignRules';

import { MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { useNotify } from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { type Ruleset, type RulesetPatch } from '@/lib/utils/rules';
import { CustomMechanicSchema } from '@/lib/utils/rules/custom-mechanics';
import type { CampaignRulesView } from '@/types/campaigns';

export const HERO_LEVELS = Array.from(
    { length: MAX_CLASS_LEVEL },
    (_, i) => i + 1
);

export interface RulesFormState {
    campaignId: string;
    data: Ruleset;
    set: <K extends keyof Ruleset>(key: K, value: Ruleset[K]) => void;
}

async function rulesPatch(
    data: Ruleset,
    keys: (keyof Ruleset)[]
): Promise<RulesetPatch> {
    // Lazy: the registry pulls every system's rules into the battle entry chunk
    const { ALL_SECTIONS } = await import('@/lib/utils/rules/section-registry');

    const patchValue = (key: keyof Ruleset) => {
        const prepare = ALL_SECTIONS[key]?.prepareSave;

        if (prepare) return prepare(data[key] as Record<string, unknown>);

        if (key === 'conditions')
            return {
                enabled: data.conditions.enabled,
                exhaustion: data.conditions.exhaustion,
            };

        return data[key];
    };

    return Object.fromEntries(
        keys.map((key) => [key, patchValue(key)])
    ) as RulesetPatch;
}

export function useRulesForm(
    campaignId: string,
    opts?: { initial?: CampaignRulesView }
) {
    const query = useCampaignRules(campaignId, opts);

    const update = useUpdateCampaignRules(campaignId);

    const notify = useNotify();

    const t = useTranslations('rules');

    const [changes, setChanges] = useState<Partial<Ruleset>>({});

    const server = query.data;

    const merged = server && { ...server, ...changes };

    const data: Ruleset | undefined = merged && {
        ...merged,
        conditions: {
            ...merged.conditions,
            custom: server.conditions.custom,
        },
    };

    const dirtyKeys = server
        ? (Object.keys(changes) as (keyof Ruleset)[]).filter(
              (key) => !jsonEqual(changes[key], server[key])
          )
        : [];

    const form: RulesFormState | null =
        server && data
            ? {
                  campaignId,
                  data,
                  set: (key, value) =>
                      setChanges((prev) => ({
                          ...prev,
                          [key]:
                              key === 'system' &&
                              (value as Ruleset['system']).key ===
                                  server.system.key &&
                              !(value as Ruleset['system']).modules
                                  ? server.system
                                  : value,
                      })),
              }
            : null;

    const invalid =
        dirtyKeys.includes('customMechanics') &&
        !data?.customMechanics.list.every(
            (m) => CustomMechanicSchema.safeParse(m).success
        );

    const save = async () => {
        if (!data || dirtyKeys.length === 0) return true;

        if (invalid) return false;

        const patch = await rulesPatch(data, dirtyKeys);

        const sent = changes;

        try {
            await update.mutateAsync(patch);
            // what was edited while the request was on its way stays unsaved
            setChanges((prev) =>
                Object.fromEntries(
                    Object.entries(prev).filter(
                        ([key, value]) =>
                            sent[key as keyof Ruleset] !== value
                    )
                )
            );

            return true;
        } catch (error) {
            await notify(
                error instanceof Error ? error.message : t('form.saveFailed')
            );

            return false;
        }
    };

    return {
        form,
        save,
        isSaving: update.isPending,
        isDirty: dirtyKeys.length > 0,
        isInvalid: invalid,
        systemLocked: query.data?.systemLocked ?? false,
        isLoading: query.isLoading,
        loadError: query.isError ? query.error : null,
        reload: () => void query.refetch(),
        reset: () => setChanges({}),
        dirtyKeys,
        resetKey: (key: keyof Ruleset) =>
            setChanges((prev) => {
                const next = { ...prev };

                delete next[key];

                return next;
            }),
    };
}
