'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { useMagicConversion } from './useMagicConversion';

import { ApiError } from '@/lib/api/client';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    useCampaignRules,
    useUpdateCampaignRules,
} from '@/lib/hooks/campaigns';
import { invalidateCampaignExceptRules } from '@/lib/hooks/campaigns/invalidate';
import {
    useContentSave,
    useNotify,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import {
    type EditBase,
    fieldFingerprint,
} from '@/lib/utils/content/edit-patch';
import { type Ruleset, type RulesetPatch } from '@/lib/utils/rules';
import { editViewOf } from '@/lib/utils/rules/builder/edit-view';
import { paymentChanged } from '@/lib/utils/rules/magic-layers/payment-lock';
import { MagicLayersShape } from '@/lib/utils/rules/magic-layers/schema';
import { CustomMechanicSchema } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { CampaignRulesView } from '@/types/campaign/campaigns';

export interface RulesFormState {
    campaignId: string;
    data: Ruleset;
    /** The draft holds changes the server has not seen */
    isDirty: boolean;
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

/** The draft over the stored rules; custom conditions are written apart and stay theirs */
function shownRules(server: Ruleset, changes: Partial<Ruleset>): Ruleset {
    const merged = { ...server, ...changes };

    return {
        ...merged,
        conditions: {
            ...merged.conditions,
            custom: server.conditions.custom,
        },
    };
}

/** A base picked back without add-ons is the stored one again */
function draftValue<K extends keyof Ruleset>(
    key: K,
    value: Ruleset[K],
    server: Ruleset
) {
    const system = value as Ruleset['system'];

    return key === 'system' &&
        system.key === server.system.key &&
        !system.modules
        ? server.system
        : value;
}

/** What was edited while the request was on its way stays unsaved */
const editedSince = (now: Partial<Ruleset>, sent: Partial<Ruleset>) =>
    Object.fromEntries(
        Object.entries(now).filter(
            ([key, value]) => sent[key as keyof Ruleset] !== value
        )
    );

const baseOf = (view: object, keys: string[]): EditBase =>
    Object.fromEntries(
        keys.map((key) => [
            key,
            fieldFingerprint((view as Record<string, unknown>)[key]),
        ])
    );

const withoutKey = (changes: Partial<Ruleset>, key: keyof Ruleset) => {
    const next = { ...changes };

    delete next[key];

    return next;
};

interface RulesFormOptions {
    initial?: CampaignRulesView;
    /** True for a page that keeps this draft */
    keeps?: (url: URL) => boolean;
    /** Names a section in the conflict question */
    labelOf?: (key: string) => string;
}

const editedKeys = (
    changes: Partial<Ruleset>,
    server: Ruleset | undefined
): (keyof Ruleset)[] =>
    server
        ? (Object.keys(changes) as (keyof Ruleset)[]).filter(
              (key) => !jsonEqual(changes[key], server[key])
          )
        : [];

const hasBrokenMechanic = (data: Ruleset | undefined): boolean =>
    !data?.customMechanics.list.every(
        (m) => CustomMechanicSchema.safeParse(m).success
    );

const hasBrokenScale = (data: Ruleset | undefined): boolean =>
    !data?.scales.list.every((s) => ScaleSchema.safeParse(s).success);

const isStaleConversion = (error: unknown): boolean =>
    error instanceof ApiError &&
    error.errorKey === API_ERRORS.MAGIC_CONVERSION_STALE;

/** The DM closed the hero table: nothing is written */
const CANCELLED = Symbol('cancelled');

export function useRulesForm(
    campaignId: string,
    opts?: RulesFormOptions
) {
    const query = useCampaignRules(campaignId, opts);

    const update = useUpdateCampaignRules(campaignId);

    const notify = useNotify();

    const t = useTranslations('rules');

    const contentSave = useContentSave();

    const queryClient = useQueryClient();

    const conversion = useMagicConversion(campaignId);

    const [changes, setChanges] = useState<Partial<Ruleset>>({});

    // the section as it was when its edit began: a refetch does not move it
    const [bases, setBases] = useState<EditBase>({});

    const server = query.data;

    const data: Ruleset | undefined = server && shownRules(server, changes);

    const dirtyKeys = editedKeys(changes, server);

    useUnsavedChangesGuard(dirtyKeys.length > 0, undefined, opts?.keeps);

    const form: RulesFormState | null =
        server && data
            ? {
                  campaignId,
                  data,
                  isDirty: dirtyKeys.length > 0,
                  set: (key, value) => {
                      if (!(key in changes))
                          setBases((prev) => ({
                              ...prev,
                              [key]: fieldFingerprint(editViewOf(server)[key]),
                          }));

                      setChanges((prev) => ({
                          ...prev,
                          [key]: draftValue(key, value, server),
                      }));
                  },
              }
            : null;

    const invalid =
        (dirtyKeys.includes('customMechanics') && hasBrokenMechanic(data)) ||
        (dirtyKeys.includes('scales') && hasBrokenScale(data)) ||
        (dirtyKeys.includes('magicLayers') &&
            !MagicLayersShape.safeParse(data?.magicLayers).success);

    /** Another payment converts the heroes: the DM confirms their table first */
    const write = async ({
        _base,
        ...patch
    }: RulesetPatch): Promise<CampaignRulesView | typeof CANCELLED> => {
        const switches =
            !!patch.magicLayers &&
            !!server &&
            !!data &&
            paymentChanged(server, data);

        if (!switches) return update.mutateAsync({ ...patch, _base });

        for (let stale = false; ; stale = true) {
            const answer = await conversion.ask(patch, { stale });

            if (!answer) return CANCELLED;

            try {
                const saved = await update.mutateAsync({
                    ...patch,
                    _base,
                    ...(answer.expected && { conversion: answer.expected }),
                });

                if (answer.expected)
                    await invalidateCampaignExceptRules(
                        queryClient,
                        campaignId
                    );

                return saved;
            } catch (error) {
                if (!isStaleConversion(error)) throw error;
            }
        }
    };

    const save = async () => {
        if (!data || dirtyKeys.length === 0) return true;

        if (invalid) return false;

        const patch = await rulesPatch(data, dirtyKeys);

        const sent = changes;

        try {
            const result = await contentSave(
                {
                    ...patch,
                    _base: Object.fromEntries(
                        dirtyKeys.map((key) => [key, bases[key]])
                    ),
                },
                async (body) =>
                    Object.keys(body).some((key) => key !== '_base')
                        ? write(body)
                        : // every section was given up: theirs is read anew
                          (await query.refetch()).data,
                undefined,
                opts?.labelOf
            );

            if (!result || result.saved === CANCELLED) return false;

            setChanges((prev) => editedSince(prev, sent));

            const stored = result.saved;

            // a section edited again meanwhile now stands on what this save stored
            if (stored)
                setBases((prev) => ({
                    ...prev,
                    ...baseOf(editViewOf(stored), Object.keys(sent)),
                }));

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
        conversion: conversion.request,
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
            setChanges((prev) => withoutKey(prev, key)),
    };
}
