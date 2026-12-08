'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { SpellGroupSection } from './SpellGroupSection';

import { GroupRail, type RailItem } from '@/components/common/rail/GroupRail';
import { COLLAPSE_ABOVE } from '@/lib/constants/list-collapse';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import type { useSpellsList } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/use-translator';
import { calculateTotalSpellsInGroup } from '@/lib/utils/spells/spells';

interface SpellCatalogProps {
    campaignId: string;
    list: ReturnType<typeof useSpellsList>;
}

const SEP = '\u001f';

export function SpellCatalog({ campaignId, list }: SpellCatalogProps) {
    const t = useTranslations('spells.catalog');

    const tc = useTranslations('gameTerms.ungrouped');

    const tg = useTranslator('gameTerms');

    const [picked, setPicked] = useState<string | null>(null);

    const [openLocal, setOpen] = useState<string[] | null>(null);

    const { groups, spellGroups } = list.view;

    const open = openLocal ?? groups.slice(0, 1).map(([name]) => name);

    const items: RailItem[] = groups.map(([name, levels]) => ({
        key: name,
        label: groupDisplayName(name, tc('spellGroup')),
        count: calculateTotalSpellsInGroup(levels),
        children: levels.map(([level, spells]) => ({
            key: `${name}${SEP}${level}`,
            label: tg(`spellLevels.${level}`),
            count: spells.length,
        })),
    }));

    const [pickedGroup, pickedLevel] = (picked ?? '').split(SEP);

    const valid = groups.some(
        ([name, levels]) =>
            name === pickedGroup &&
            (pickedLevel === undefined ||
                levels.some(([level]) => String(level) === pickedLevel))
    );

    const selectedGroup = valid ? pickedGroup : null;

    const levelFilter = valid && pickedLevel !== undefined ? Number(pickedLevel) : null;

    const visible = selectedGroup ? groups.filter(([name]) => name === selectedGroup) : groups;

    const total = items.reduce((sum, item) => sum + item.count, 0);

    const collapsible = total > COLLAPSE_ABOVE && !list.search.isActive;

    const toggle = (key: string) =>
        setOpen(
            open.includes(key) ? open.filter((k) => k !== key) : [...open, key]
        );

    return (
        <div className="gap-6 space-y-4 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:space-y-0">
            <nav
                aria-label={t('rail')}
                className="ds-panel rounded-xl p-2 lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:self-start"
            >
                <GroupRail
                    items={items}
                    selected={valid ? picked : null}
                    onSelect={setPicked}
                    allLabel={t('all')}
                />
            </nav>
            <div className="min-w-0 space-y-3">
                {visible.map(([name, levels], index) => (
                    <SpellGroupSection
                        key={name}
                        group={{ name, levels }}
                        campaignId={campaignId}
                        spellGroups={spellGroups}
                        open={!collapsible || selectedGroup === name || open.includes(name)}
                        levelFilter={selectedGroup === name ? levelFilter : null}
                        actions={{
                            onToggle:
                                collapsible && selectedGroup !== name
                                    ? () => toggle(name)
                                    : undefined,
                            onRemoveFromGroup: list.actions.removeFromGroup,
                            onMoveToGroup: list.actions.moveToGroup,
                        }}
                        tour={index === 0}
                    />
                ))}
            </div>
        </div>
    );
}
