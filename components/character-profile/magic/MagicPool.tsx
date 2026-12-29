'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { useProfile } from '../ProfileContext';
import { PrepareCopies } from './PrepareCopies';

import { MagicPoolBar } from '@/components/battle/magic/MagicPoolBar';
import { HudIconButton } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { useMagicResources } from '@/lib/hooks/characters';
import { clamp } from '@/lib/utils/common/clamp';
import type { SheetMagicLayer } from '@/types/characters/sheet';

/** The reserves a campaign payment keeps on the hero */
export function MagicPool({ prepare }: { prepare?: boolean }) {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.magic');

    const [open, setOpen] = useState(false);

    const layer = sheet.magicLayer;

    if (!layer) return null;

    const { pool, uses, copies } = layer;

    const prepares =
        !!prepare &&
        layer.pay === 'copies' &&
        (sheet.viewer.isOwner || sheet.viewer.isDM);

    if (!pool && !uses?.length && !copies?.length && !prepares) return null;

    return (
        <div className="mb-4 flex flex-col gap-3">
            {pool && <ManaRow pool={pool} />}
            {!!uses?.length && (
                <ReserveList
                    title={t('usesTitle')}
                    rows={uses.map((u) => ({
                        key: u.spellId,
                        text: t('uses', {
                            spell: u.name,
                            left: u.left,
                            uses: u.uses,
                        }),
                    }))}
                />
            )}
            {!!copies?.length && (
                <ReserveList
                    title={t('copiesTitle')}
                    rows={copies.map((c) => ({
                        key: c.key,
                        text: t('copies', {
                            spell: c.name,
                            left: c.left,
                            total: c.total,
                        }),
                    }))}
                />
            )}
            {prepares && (
                <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    onClick={() => setOpen(true)}
                >
                    {t('prepare')}
                </Button>
            )}
            {open && <PrepareCopies onClose={() => setOpen(false)} />}
        </div>
    );
}

function ManaRow({ pool }: { pool: NonNullable<SheetMagicLayer['pool']> }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.magic');

    const magic = useMagicResources(campaignId, characterId);

    const canEdit =
        !pool.fixed &&
        !!sheet.rest?.persist &&
        (sheet.viewer.isOwner || sheet.viewer.isDM);

    const { name, current, max } = pool;

    const step = max >= 100 ? 10 : 1;

    const setLeft = (left: number) =>
        magic.setMana(pool, clamp(left, 0, max));

    return (
        <div className="flex flex-wrap items-end gap-2">
            <MagicPoolBar
                current={current}
                max={max}
                name={name}
                colour={pool.color}
                view={pool.view}
                caption={t('mana', { name, current, max })}
                className="min-w-40 flex-1"
            />
            {canEdit && (
                <div className="flex items-center gap-1">
                    <HudIconButton
                        aria-label={t('manaSpend', { name, step })}
                        disabled={magic.isPending || current <= 0}
                        onClick={() => setLeft(current - step)}
                    >
                        <Minus className="size-4" />
                    </HudIconButton>
                    <BoundedNumberInput
                        aria-label={t('manaSet', { name })}
                        className="w-20 text-center"
                        value={current}
                        min={0}
                        max={max}
                        disabled={magic.isPending}
                        onCommit={(left) => magic.setMana(pool, left)}
                    />
                    <HudIconButton
                        aria-label={t('manaRestore', { name, step })}
                        disabled={magic.isPending || current >= max}
                        onClick={() => setLeft(current + step)}
                    >
                        <Plus className="size-4" />
                    </HudIconButton>
                </div>
            )}
        </div>
    );
}

function ReserveList({
    title,
    rows,
}: {
    title: string;
    rows: { key: string; text: string }[];
}) {
    return (
        <div>
            <h3 className="hud-label mb-1">{title}</h3>
            <ul className="text-sm">
                {rows.map((r) => (
                    <li
                        key={r.key}
                        className="border-b border-hud-rule py-1.5 break-words last:border-b-0"
                    >
                        {r.text}
                    </li>
                ))}
            </ul>
        </div>
    );
}
