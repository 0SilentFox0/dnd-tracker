'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { useProfile } from '../ProfileContext';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { HudIconButton } from '@/components/hud';
import { useMagicResources } from '@/lib/hooks/characters';

/** Mounted while open, so the draft starts from what is prepared now */
export function PrepareCopies({ onClose }: { onClose: () => void }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.magic');

    const tc = useTranslations('common.actions');

    const magic = useMagicResources(campaignId, characterId);

    const layer = sheet.magicLayer;

    const [draft, setDraft] = useState<Record<string, number>>(() =>
        Object.fromEntries(
            (layer?.copies ?? []).map((c) => [c.key, c.total])
        )
    );

    const spent = new Map(
        (layer?.copies ?? []).map((c) => [c.key, c.total - c.left])
    );

    const leveled = sheet.spells.filter((s) => s.level > 0);

    const places = Object.entries(layer?.capacity ?? {})
        .map(([level, max]) => ({ level: Number(level), max }))
        .filter((p) => p.max > 0)
        .sort((a, b) => a.level - b.level);

    const change = (key: string, by: number) =>
        setDraft((d) => ({ ...d, [key]: (d[key] ?? 0) + by }));

    const save = async () => {
        const copies = Object.fromEntries(
            Object.entries(draft).filter(([, count]) => count > 0)
        );

        if (await magic.saveCopies(copies)) onClose();
    };

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange: (open) => !open && onClose(),
                title: t('prepare'),
                description: t('prepareHint'),
            }}
            submit={{ label: t('prepareSave'), pending: magic.isPending }}
            cancel={{ label: tc('cancel') }}
            onSubmit={save}
        >
            {places.length === 0 && <p>{t('noCopyPlaces')}</p>}
            {places.length > 0 && leveled.length === 0 && (
                <p>{t('noKnownSpells')}</p>
            )}
            {leveled.length > 0 &&
                places.map(({ level, max }) => {
                    const eligible = leveled.filter((s) =>
                        layer?.raise ? s.level <= level : s.level === level
                    );

                    const used = eligible.reduce(
                        (sum, s) => sum + (draft[`${level}:${s.id}`] ?? 0),
                        0
                    );

                    return (
                        <fieldset key={level}>
                            <legend className="hud-label mb-1">
                                {t('capacity', { level, used, max })}
                            </legend>
                            <ul>
                                {eligible.map((s) => {
                                    const key = `${level}:${s.id}`;

                                    const count = draft[key] ?? 0;

                                    return (
                                        <li
                                            key={key}
                                            className="flex items-center gap-2"
                                        >
                                            <span className="min-w-0 flex-1 truncate text-sm">
                                                {s.name}
                                            </span>
                                            <HudIconButton
                                                aria-label={t('removeCopy', {
                                                    spell: s.name,
                                                })}
                                                disabled={
                                                    count <=
                                                    (spent.get(key) ?? 0)
                                                }
                                                onClick={() => change(key, -1)}
                                            >
                                                <Minus className="size-4" />
                                            </HudIconButton>
                                            <b className="hud-num w-6 text-center">
                                                {count}
                                            </b>
                                            <HudIconButton
                                                aria-label={t('addCopy', {
                                                    spell: s.name,
                                                })}
                                                disabled={used >= max}
                                                onClick={() => change(key, 1)}
                                            >
                                                <Plus className="size-4" />
                                            </HudIconButton>
                                        </li>
                                    );
                                })}
                            </ul>
                        </fieldset>
                    );
                })}
        </FormDialog>
    );
}
