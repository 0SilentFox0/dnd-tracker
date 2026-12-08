'use client';

import { memo, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, Pencil } from 'lucide-react';

import { UnitCard } from './card/UnitCard';
import { UnitGroupDialog } from './UnitGroupDialog';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { Reveal } from '@/components/common/entity/Reveal';
import { HudButton } from '@/components/hud/HudButton';
import { Button } from '@/components/ui/button';
import { type SpellLookup, useGroupLabel } from '@/lib/hooks/units';
import { cn } from '@/lib/utils';
import {
    carriesUnit,
    readGroupDrop,
    UNIT_DRAG_TYPE,
} from '@/lib/utils/units/drag';
import { isTypeGroup, type UnitRaceGroup } from '@/lib/utils/units/group-units';
import type { Race } from '@/types/races';
import type { Unit } from '@/types/units';

interface UnitGroupSectionProps {
    group: UnitRaceGroup<Race>;
    campaignId: string;
    spellLookup: SpellLookup;
    open: boolean;
    actions: {
        onToggle?: () => void;
        onDeleteUnit?: (unitId: string) => void;
        onDrop?: (unitId: string, data: Partial<Unit>) => void;
    };
}

export const UnitGroupSection = memo(function UnitGroupSection({
    group,
    campaignId,
    spellLookup,
    open,
    actions,
}: UnitGroupSectionProps) {
    const t = useTranslations('units.group');

    const [editing, setEditing] = useState(false);

    const [over, setOver] = useState(false);

    const title = useGroupLabel()(group);

    const raceDrop = !isTypeGroup(group.key);

    const units = useMemo(
        () => group.tiers.flatMap((tier) => tier.units),
        [group.tiers]
    );

    const { onDeleteUnit } = actions;

    const cardActions = useMemo(
        () => ({ onDelete: onDeleteUnit }),
        [onDeleteUnit]
    );

    const heading = (
        <>
            <EntityIcon
                src={group.icon}
                name={title}
                className="size-9 shrink-0"
            />
            <span className="min-w-0 flex-1">
                <span className="hud-sc block truncate text-lg text-hud-ink">
                    {title}
                </span>
                <span className="text-sm text-hud-muted">
                    {t('total', { count: group.total })}
                </span>
            </span>
        </>
    );

    return (
        <section
            id={`unit-group-${group.key}`}
            className="scroll-mt-24"
        >
            <div
                className={cn(
                    'ds-panel flex items-center gap-2 rounded-xl px-3 py-2',
                    over && 'ring-1 ring-hud-accent'
                )}
                onDragOver={(e) => {
                    if (!raceDrop || !carriesUnit(e)) return;

                    e.preventDefault();
                }}
                onDragEnter={(e) => raceDrop && carriesUnit(e) && setOver(true)}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                    setOver(false);

                    if (!raceDrop) return;

                    const drop = readGroupDrop(
                        e.dataTransfer.getData(UNIT_DRAG_TYPE),
                        group.key
                    );

                    if (!drop) return;

                    e.preventDefault();
                    actions.onDrop?.(drop.unitId, drop.data);
                }}
            >
                {actions.onToggle ? (
                    <HudButton
                        aria-expanded={open}
                        onClick={actions.onToggle}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                        {heading}
                        <ChevronDown
                            aria-hidden
                            className={cn(
                                'size-4 text-hud-muted transition-transform',
                                open && 'rotate-180'
                            )}
                        />
                    </HudButton>
                ) : (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        {heading}
                    </div>
                )}
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t('edit', { name: title })}
                    onClick={() => setEditing(true)}
                >
                    <Pencil className="size-4" />
                </Button>
            </div>
            {editing && (
                <UnitGroupDialog
                    campaignId={campaignId}
                    group={group}
                    onClose={() => setEditing(false)}
                />
            )}
            <Reveal open={open}>
                {units.length === 0 ? (
                    <p className="pt-2 text-sm text-hud-muted">{t('dropHint')}</p>
                ) : (
                    <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2 xl:grid-cols-3">
                        {units.map((unit) => (
                            <UnitCard
                                key={unit.id}
                                unit={unit}
                                campaignId={campaignId}
                                spellLookup={spellLookup}
                                actions={cardActions}
                            />
                        ))}
                    </div>
                )}
            </Reveal>
        </section>
    );
});
