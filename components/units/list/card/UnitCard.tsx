'use client';

import { type DragEvent, memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ExternalLink, GripVertical, Pencil, Trash2 } from 'lucide-react';

import { UnitActionRows } from './UnitActionRows';
import { UnitCardHeader } from './UnitCardHeader';
import { UnitCardStats } from './UnitCardStats';
import { UnitFacts } from './UnitFacts';
import { UnitMagicBlock } from './UnitMagicBlock';
import { UnitTraitRows } from './UnitTraitRows';

import { HexBadge } from '@/components/common/badges';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import {
    EntityPortrait,
    LIST_PORTRAIT_CLASS,
} from '@/components/common/entity/images/EntityPortrait';
import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { HudCard } from '@/components/hud/page';
import { useCanEditContent } from '@/lib/hooks/common';
import { useConfirm } from '@/lib/hooks/common';
import type { SpellLookup } from '@/lib/hooks/units';
import { cn } from '@/lib/utils';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { UNIT_DRAG_TYPE, unitDragPayload } from '@/lib/utils/units/drag';
import { unitCardModel } from '@/lib/utils/units/view/card-model';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';

interface UnitCardProps {
    unit: UnitListRow;
    campaignId: string;
    system?: RuleSystemDefinition;
    spellLookup?: SpellLookup;
    leaving?: boolean;
    actions?: { onDelete?: (unitId: string) => void };
}

export const UnitCard = memo(function UnitCard({
    unit,
    campaignId,
    system,
    spellLookup,
    leaving,
    actions,
}: UnitCardProps) {
    const t = useTranslations('units.card');

    const tActions = useTranslations('common.actions');

    const confirm = useConfirm();

    const writable = useCanEditContent();

    const model = useMemo(() => unitCardModel(unit, system), [unit, system]);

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
            state={{ leaving }}
            className={ORNATE_CARD_CLASS}
        >
            <OrnateCorners />
            {writable && (
                <div
                    data-testid="unit-card-drag"
                    draggable
                    onDragStart={handleDragStart}
                    title={t('dragTitle')}
                    className="absolute top-3 left-3 z-10 cursor-grab touch-none text-hud-ink drop-shadow hover:text-hud-accent-fg active:cursor-grabbing"
                >
                    <GripVertical aria-hidden className="size-4" />
                </div>
            )}
            {writable && (
            <div className="absolute top-3 right-3 z-10">
                <ActionsMenu
                    label={t('actions.menu')}
                    stopPropagation
                    triggerSize="icon-sm"
                    triggerClassName="rounded-lg border border-hud-accent/30"
                    actions={[
                        { label: t('actions.open'), icon: ExternalLink, href },
                        { label: t('actions.edit'), icon: Pencil, href: `${href}/edit` },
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
            )}
            <div className="grid grid-cols-[10.5rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-4 gap-y-4 p-5 pb-7 @3xl:grid-cols-[15rem_minmax(0,1fr)] @5xl:grid-cols-[15rem_minmax(0,1fr)_auto]">
                <EntityPortrait
                    arched
                    src={model.avatar}
                    name={model.name}
                    className={cn(LIST_PORTRAIT_CLASS, 'col-start-1 row-start-2 @md:row-span-2 @md:row-start-1')}
                    badge={
                        model.stats.cr === null ? undefined : (
                            <HexBadge
                                value={model.stats.cr}
                                label={`${t('stats.cr')} ${model.stats.cr}`}
                                tone="accent"
                                caption={{ text: t('stats.cr') }}
                                className="size-14"
                            />
                        )
                    }
                />
                <UnitCardHeader model={model} />
                <div className="col-start-2 row-start-2 min-w-0 space-y-3">
                    <UnitActionRows actions={model.actions} />
                    <UnitFacts facts={model.facts} />
                    <UnitTraitRows traits={model.traits} />
                </div>
                <div className="col-span-2 row-start-3 @5xl:col-span-1 @5xl:col-start-3 @5xl:row-span-2 @5xl:row-start-1">
                    <UnitCardStats model={model} />
                </div>
                {model.hasMagic && spellLookup && (
                    <div className="col-span-2 row-start-4 @5xl:col-span-3 @5xl:row-start-3">
                        <UnitMagicBlock unit={unit} lookup={spellLookup} />
                    </div>
                )}
            </div>
        </HudCard>
    );
});
