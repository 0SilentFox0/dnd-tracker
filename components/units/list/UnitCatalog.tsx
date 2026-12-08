'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { UnitGroupSection } from './UnitGroupSection';

import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import { COLLAPSE_ABOVE } from '@/lib/constants/list-collapse';
import {
    useGroupLabel,
    type useUnitsList,
    useUnitSpellIndex,
} from '@/lib/hooks/units';
import {
    readUnitDrop,
    UNIT_DRAG_TYPE,
} from '@/lib/utils/units/drag';
import { isTypeGroup, raceIdOfGroup } from '@/lib/utils/units/group-units';

interface UnitCatalogProps {
    campaignId: string;
    list: ReturnType<typeof useUnitsList>;
}

export function UnitCatalog({ campaignId, list }: UnitCatalogProps) {
    const t = useTranslations('units.catalog');

    const labelOf = useGroupLabel();

    const lookup = useUnitSpellIndex(campaignId);

    const [picked, setPicked] = useState<string | null>(null);

    const { groups, open, setOpen } = list.view;

    const selected = groups.some((g) => g.key === picked) ? picked : null;

    const collapsible = list.units.length > COLLAPSE_ABOVE;

    const visible = selected ? groups.filter((g) => g.key === selected) : groups;

    const items: RailItem[] = groups.map((g) => ({
        key: g.key,
        label: labelOf(g),
        count: g.total,
        icon: (
            <EntityIcon
                src={g.icon}
                name={labelOf(g)}
                className="size-5 shrink-0 text-xs"
            />
        ),
    }));

    const toggle = (key: string) =>
        setOpen(
            open.includes(key) ? open.filter((k) => k !== key) : [...open, key]
        );

    return (
        <div className="gap-6 space-y-4 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:space-y-0">
            <nav
                aria-label={t('rail')}
                className="lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:self-start"
            >
                <GroupRail
                    items={items}
                    selected={selected}
                    onSelect={setPicked}
                    allLabel={t('all')}
                    drop={{
                        accepts: (e) => e.dataTransfer.types.includes(UNIT_DRAG_TYPE),
                        onDrop: (key, e) => {
                            if (isTypeGroup(key)) return;

                            const drop = readUnitDrop(
                                e.dataTransfer.getData(UNIT_DRAG_TYPE),
                                { raceId: raceIdOfGroup(key) }
                            );

                            if (drop) list.actions.drop(drop.unitId, drop.data);
                        },
                    }}
                />
            </nav>
            <div className="min-w-0 space-y-8">
                {visible.map((group) => (
                    <UnitGroupSection
                        key={group.key}
                        group={group}
                        campaignId={campaignId}
                        spellLookup={lookup}
                        open={
                            !collapsible ||
                            selected === group.key ||
                            open.includes(group.key)
                        }
                        actions={{
                            onToggle: collapsible
                                ? () => toggle(group.key)
                                : undefined,
                            onDeleteUnit: list.actions.deleteUnit,
                            onDrop: list.actions.drop,
                        }}
                    />
                ))}
            </div>
        </div>
    );
}
