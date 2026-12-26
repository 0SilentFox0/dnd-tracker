'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { abilitySaveError, useAbilityValidity } from '@/lib/hooks/abilities';
import { useConfirm, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { ArmorStats } from '@/lib/utils/artifacts/armor-stats';
import {
    type ArtifactFormState,
    type ArtifactFormSubmitPayload,
    buildArtifactPayload,
} from '@/lib/utils/artifacts/artifact-form';
import type { WeaponStats } from '@/lib/utils/artifacts/weapon-stats';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { ItemStats } from '@/lib/utils/items/item-stats';

interface UseArtifactFormOptions {
    initial: Omit<ArtifactFormState, 'weapon' | 'armor' | 'item'> & {
        weapon?: WeaponStats;
        armor?: ArmorStats | null;
        item?: ItemStats | null;
    };
    mode: 'create' | 'edit';
    /** `untouched` is the payload of the form as seeded; resolving false keeps the form open */
    onSubmit: (
        payload: ArtifactFormSubmitPayload,
        untouched: ArtifactFormSubmitPayload
    ) => Promise<void | false>;
    onDelete?: () => Promise<void>;
}

export function useArtifactForm({
    initial,
    mode,
    onSubmit,
    onDelete,
}: UseArtifactFormOptions) {
    const t = useTranslations();

    const ta = useTranslator('abilityEditor');

    const confirm = useConfirm();

    const [seed] = useState<ArtifactFormState>({
        ...initial,
        weapon: initial.weapon ?? {},
        armor: initial.armor ?? null,
    });

    const [fields, setFields] = useState(seed);

    const dirty = useMemo(() => !jsonEqual(seed, fields), [seed, fields]);

    const abilities = useAbilityValidity();

    const [isSaving, setIsSaving] = useState(false);

    const [left, setLeft] = useState(false);

    const [error, setError] = useState<string | null>(null);

    useUnsavedChangesGuard(dirty && !left);

    const setField = <K extends keyof ArtifactFormState>(
        key: K,
        value: ArtifactFormState[K]
    ) => setFields((prev) => ({ ...prev, [key]: value }));

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();

        if (isSaving || !abilities.valid) return;

        if (!fields.name.trim()) {
            setError(t('common.form.nameRequired'));

            return;
        }

        setIsSaving(true);
        setError(null);

        try {
            const written = await onSubmit(
                buildArtifactPayload(fields, mode, seed),
                buildArtifactPayload(seed, mode, seed)
            );

            if (written === false) setIsSaving(false);
            // stays busy until the list opens: a second click would create a copy
            else setLeft(true);
        } catch (err) {
            setIsSaving(false);
            setError(
                abilitySaveError(
                    err,
                    mode === 'edit'
                        ? t('common.form.updateFailed')
                        : t('common.form.createFailed'),
                    ta
                )
            );
        }
    };

    const remove = () =>
        onDelete
            ? confirm({
                  title: t('artifacts.list.confirmDelete'),
                  confirmLabel: t('common.actions.delete'),
                  destructive: true,
                  onConfirm: async () => {
                      await onDelete();
                      setLeft(true);
                  },
              })
            : Promise.resolve(false);

    return {
        form: { data: fields, set: setField },
        abilities,
        status: { isSaving, isBusy: isSaving, error },
        actions: { submit, remove },
    };
}
