'use client';

import { type DragEvent, memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ExternalLink, GripVertical, Trash2 } from 'lucide-react';

import { UnitActionRows } from './UnitActionRows';
import { UnitCardHeader } from './UnitCardHeader';
import { UnitCardStats } from './UnitCardStats';
import { UnitFacts } from './UnitFacts';
import { UnitMagicBlock } from './UnitMagicBlock';
import { UnitTraitRows } from './UnitTraitRows';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { HudCard } from '@/components/hud/page';
import { useConfirm } from '@/lib/hooks/common';
import type { SpellLookup } from '@/lib/hooks/units';
import { unitCardModel } from '@/lib/utils/units/card-model';
import { UNIT_DRAG_TYPE, unitDragPayload } from '@/lib/utils/units/drag';
import type { Unit } from '@/types/units';

interface UnitCardProps {
    unit: Unit;
    campaignId: string;
    spellLookup?: SpellLookup;
    actions?: { onDelete?: (unitId: string) => void };
}

export const UnitCard = memo(function UnitCard({
    unit,
    campaignId,
    spellLookup,
    actions,
}: UnitCardProps) {
    const t = useTranslations('units.card');

    const tActions = useTranslations('common.actions');

    const confirm = useConfirm();

    const model = useMemo(() => unitCardModel(unit), [unit]);

    const href = `/campaigns/${campaignId}/dm/units/${unit.id}`;

    const handleDragStart = (e: DragEvent) => {
        e.dataTransfer.setData(UNIT_DRAG_TYPE, unitDragPayload(unit));
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', unit.name);
    };

    const handleDelete = async () => {
        const ok = await confirm({
            title: t('deleteTitle', { name: unit.name }),
            confirmLabel: tActions('delete'),
            destructive: true,
        });

        if (ok) actions?.onDelete?.(unit.id);
    };

    return (
        <HudCard
            link={{ href, label: unit.name }}
            className="group/card relative space-y-4 p-4 pb-12"
        >
            <div
                data-testid="unit-card-drag"
                draggable
                onDragStart={handleDragStart}
                title={t('dragTitle')}
                className="absolute top-1 left-0.5 z-10 cursor-grab touch-none text-hud-muted hover:text-hud-ink active:cursor-grabbing"
            >
                <GripVertical aria-hidden className="size-4" />
            </div>
            <UnitCardHeader model={model} />
            <UnitCardStats model={model} />
            <UnitActionRows actions={model.actions} />
            <UnitFacts facts={model.facts} />
            <UnitTraitRows traits={model.traits} />
            {model.hasMagic && spellLookup && (
                <UnitMagicBlock unit={unit} lookup={spellLookup} />
            )}
            <div className="absolute right-2 bottom-2 z-10 opacity-100 transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within/card:opacity-100 pointer-fine:group-hover/card:opacity-100">
                <ActionsMenu
                    label={t('actions.menu')}
                    stopPropagation
                    actions={[
                        { label: t('actions.open'), icon: ExternalLink, href },
                        {
                            label: t('actions.delete'),
                            icon: Trash2,
                            destructive: true,
                            separatorBefore: true,
                            onSelect: handleDelete,
                        },
                    ]}
                />
            </div>
        </HudCard>
    );
});
