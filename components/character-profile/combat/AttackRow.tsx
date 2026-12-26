'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Crosshair, Dices, Flame, Swords } from 'lucide-react';

import { useProfile } from '../ProfileContext';
import { useSheetRoll } from '../sheet/SheetRollProvider';
import { Breakdown } from './Breakdown';

import { HudButton } from '@/components/hud';
import { AttackType } from '@/lib/constants/battle';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format/format';
import { stagger } from '@/lib/utils/common/motion';
import type { SheetAttack, SheetTotal } from '@/types/characters/sheet';

type Panel = 'hit' | 'damage';

const ICON_BTN =
    'motion-press flex size-12 shrink-0 items-center justify-center rounded-sm border border-hud-line hover:bg-hud-raised';

function StatButton({
    label,
    value,
    pressed,
    onClick,
}: {
    label: string;
    value: string;
    pressed: boolean;
    onClick: () => void;
}) {
    return (
        <HudButton
            aria-pressed={pressed}
            onClick={onClick}
            className={cn(
                'motion-press flex h-12 min-w-20 flex-col items-center justify-center rounded-sm border px-3 text-center hover:bg-hud-raised',
                pressed ? 'border-hud-accent' : 'border-hud-line'
            )}
        >
            <span className="hud-label">{label}</span>
            <b className="hud-num text-xl leading-tight text-hud-ink tabular-nums">
                {value}
            </b>
        </HudButton>
    );
}

/** A figure with no lines behind it opens nothing */
function useBreakdownPanel(detail: Record<Panel, { total: SheetTotal }>) {
    const [open, setOpen] = useState<Panel | null>(null);

    const toggle = (panel: Panel) => {
        if (detail[panel].total.lines.length)
            setOpen((v) => (v === panel ? null : panel));
    };

    return { open, toggle };
}

export function AttackRow({
    attack: a,
    index,
}: {
    attack: SheetAttack;
    index: number;
}) {
    const t = useTranslations('characterProfile.combat');

    const tr = useTranslations('characterProfile.attackRoll');

    const td = useTranslations('characterProfile.damageRoll');

    const { campaignId, sheet } = useProfile();

    const { def: system } = useCampaignSystem(campaignId, sheet.system);

    const { onRoll, canRoll } = useSheetRoll();

    const rollable = canRoll && system.sheetTest.accepts({ kind: 'attack' });

    const rollDamage = (crit: boolean) =>
        onRoll({
            label: td('title', { name: a.name }),
            subject: {
                kind: 'damage',
                attackId: a.id,
                ...(crit && { crit: true }),
            },
        });

    const detail: Record<Panel, { title: string; total: SheetTotal }> = {
        hit: { title: t('toHit'), total: a.toHit },
        damage: { title: t('avgDamage'), total: a.avgDamage },
    };

    const { open, toggle } = useBreakdownPanel(detail);

    const Icon = a.kind === AttackType.RANGED ? Crosshair : Swords;

    return (
        <div
            style={stagger(index)}
            className="motion-rise border-b border-hud-rule py-2.5 first:pt-0 last:border-b-0 last:pb-0"
        >
            <div className="flex flex-wrap items-center gap-3">
                <Icon
                    aria-hidden
                    className="size-5 shrink-0 text-hud-accent-fg"
                />
                <span className="min-w-0 flex-1 truncate text-base font-medium text-hud-ink">
                    {a.name}
                </span>
                {rollable && (
                    <HudButton
                        aria-label={tr('roll', { name: a.name })}
                        onClick={() =>
                            onRoll({
                                label: tr('title', { name: a.name }),
                                subject: {
                                    kind: 'attack',
                                    attackId: a.id,
                                },
                            })
                        }
                        className={cn(ICON_BTN, 'text-hud-accent-fg')}
                    >
                        <Dices aria-hidden className="size-6" />
                    </HudButton>
                )}
                {rollable && (
                    <>
                        <HudButton
                            aria-label={td('roll', { name: a.name })}
                            onClick={() => rollDamage(false)}
                            className={cn(ICON_BTN, 'text-hud-danger')}
                        >
                            <Flame aria-hidden className="size-6" />
                        </HudButton>
                        <HudButton
                            aria-label={td('rollCrit', { name: a.name })}
                            title={td('crit')}
                            onClick={() => rollDamage(true)}
                            className={cn(
                                ICON_BTN,
                                'hud-num text-xl text-hud-accent-fg'
                            )}
                        >
                            ×2
                        </HudButton>
                    </>
                )}
                <StatButton
                    label={t('hitShort')}
                    value={signed(a.toHit.total)}
                    pressed={open === 'hit'}
                    onClick={() => toggle('hit')}
                />
                <StatButton
                    label={t('damage')}
                    value={`\u2248${a.avgDamage.total}`}
                    pressed={open === 'damage'}
                    onClick={() => toggle('damage')}
                />
            </div>
            {open && (
                <div className="mt-2">
                    <p className="text-xs text-hud-ink uppercase">
                        {detail[open].title}
                    </p>
                    <Breakdown lines={detail[open].total.lines} />
                </div>
            )}
        </div>
    );
}
