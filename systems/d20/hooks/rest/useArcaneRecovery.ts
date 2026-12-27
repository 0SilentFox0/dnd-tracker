'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useCrudMutation } from '@/lib/hooks/common';
import { characterKeys } from '@/lib/hooks/systems-kit';
import { postArcaneRecovery } from '@/systems/d20/api/rest';
import type { ArcaneRecoveryView } from '@/systems/d20/rules/rest/arcane-recovery';
import {
    MANA_PICK,
    pickedLevels,
} from '@/systems/d20/rules/rest/picked-levels';

export function useArcaneRecovery(
    campaignId: string,
    characterId: string,
    offer: ArcaneRecoveryView
) {
    const t = useTranslations('rest.errors');

    const [picks, setPicks] = useState<Record<string, number>>({});

    const save = useCrudMutation({
        mutationFn: (p: Record<string, number>) =>
            postArcaneRecovery(campaignId, characterId, p),
        invalidateKeys: [
            characterKeys.sheet(campaignId, characterId),
            characterKeys.lists(campaignId),
            characterKeys.log(campaignId, characterId),
        ],
        errorText: t('arcaneFailed'),
    });

    const total = pickedLevels(picks);

    const rows =
        offer.copies ??
        offer.slots.map((s) => ({ ...s, key: String(s.level), spell: '' }));

    const canStep = (key: string, delta: 1 | -1) => {
        const row = rows.find((r) => r.key === key);

        if (delta < 0) return (picks[key] ?? 0) > 0;

        return (
            !!row &&
            (picks[key] ?? 0) < row.spent &&
            total + row.level <= offer.budget
        );
    };

    const step = (key: string, delta: 1 | -1) =>
        canStep(key, delta) &&
        setPicks((p) => ({ ...p, [key]: (p[key] ?? 0) + delta }));

    const send = (chosen: Record<string, number>) =>
        save.mutateOk(chosen).then((ok) => ok && setPicks({}));

    const submit = () =>
        send(
            Object.fromEntries(Object.entries(picks).filter(([, n]) => n > 0))
        );

    return {
        rows,
        picks,
        total,
        canStep,
        step,
        canSubmit: total > 0 && !save.isPending,
        submit,
        restoreMana: () => send({ [MANA_PICK]: 1 }),
        isPending: save.isPending,
    };
}
