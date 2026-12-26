'use client';

import { memo, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';

import { UnitCard } from './card/UnitCard';
import { UnitGroupDialog } from './UnitGroupDialog';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { Reveal } from '@/components/common/entity/Reveal';
import { GroupHeader } from '@/components/common/rail/GroupHeader';
import { Button } from '@/components/ui/button';
import { type SpellLookup, useGroupLabel } from '@/lib/hooks/units';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import {
    carriesUnit,
    readGroupDrop,
    UNIT_DRAG_TYPE,
} from '@/lib/utils/units/drag';
import { isTypeGroup, type UnitRaceGroup } from '@/lib/utils/units/group-units';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';
import type { Race } from '@/types/content/races';
import type { Unit } from '@/types/content/units';

interface UnitGroupSectionProps {
    group: UnitRaceGroup<Race, UnitListRow>;
    campaignId: string;
    system?: RuleSystemDefinition;
    spellLookup: SpellLookup;
    open: boolean;
    leavingIds?: ReadonlySet<string>;
    actions: {
        onToggle?: () => void;
        onDeleteUnit?: (unitId: string) => void;
        onDrop?: (unitId: string, data: Partial<Unit>) => void;
    };
}

export const UnitGroupSection = memo(function UnitGroupSection({
    group,
    campaignId,
    system,
    spellLookup,
    open,
    leavingIds,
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

    return (
        <section
            id={`unit-group-${group.key}`}
            className="scroll-mt-24"
        >
            <GroupHeader
                icon={
                    <EntityIcon
                        src={group.icon}
                        name={title}
                        className="size-9 shrink-0"
                    />
                }
                title={title}
                subtitle={t('total', { count: group.total })}
                open={open}
                onToggle={actions.onToggle}
                surface={{
                    className: over ? 'ring-1 ring-hud-accent' : undefined,
                    onDragOver: (e) => {
                        if (!raceDrop || !carriesUnit(e)) return;

                        e.preventDefault();
                    },
                    onDragEnter: (e) =>
                        raceDrop && carriesUnit(e) && setOver(true),
                    onDragLeave: () => setOver(false),
                    onDrop: (e) => {
                        setOver(false);

                        if (!raceDrop) return;

                        const drop = readGroupDrop(
                            e.dataTransfer.getData(UNIT_DRAG_TYPE),
                            group.key
                        );

                        if (!drop) return;

                        e.preventDefault();
                        actions.onDrop?.(drop.unitId, drop.data);
                    },
                }}
                trailing={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('edit', { name: title })}
                        onClick={() => setEditing(true)}
                    >
                        <Pencil className="size-4" />
                    </Button>
                }
            />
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
                    <div className="grid grid-cols-1 gap-4 pt-3 2xl:grid-cols-2">
                        {units.map((unit) => (
                            <UnitCard
                                key={unit.id}
                                unit={unit}
                                campaignId={campaignId}
                                system={system}
                                spellLookup={spellLookup}
                                leaving={leavingIds?.has(unit.id)}
                                actions={cardActions}
                            />
                        ))}
                    </div>
                )}
            </Reveal>
        </section>
    );
});
