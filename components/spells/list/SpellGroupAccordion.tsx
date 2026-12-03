'use client';

import { useTranslations } from 'next-intl';
import { Edit, X } from 'lucide-react';

import { groupRenameParts } from '@/components/common/entity/group-rename';
import { GroupAccordion } from '@/components/common/entity/GroupAccordion';
import { GroupAccordionItem } from '@/components/common/entity/GroupAccordionItem';
import {
    type SpellGroupItemActions,
    SpellLevelAccordion,
} from '@/components/spells/list/SpellLevelAccordion';
import { Accordion } from '@/components/ui/accordion';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import { useSpellGroupActions } from '@/lib/hooks/spells';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import { calculateTotalSpellsInGroup } from '@/lib/utils/spells/spells';
import type { Spell, SpellGroup } from '@/types/spells';

interface SpellGroupAccordionProps {
    groupName: string;
    levels: [number, Spell[]][];
    campaignId: string;
    spellGroups: SpellGroup[];
    spellActions: SpellGroupItemActions;
    canEdit?: boolean;
    tour?: boolean;
}

export function SpellGroupAccordion({
    groupName,
    levels,
    campaignId,
    spellGroups,
    spellActions,
    canEdit = true,
    tour = false,
}: SpellGroupAccordionProps) {
    const t = useTranslations('spells');

    const tc = useTranslations('gameTerms.ungrouped');

    const group = spellGroups.find((g) => g.name === groupName);

    const groupId = group?.id;

    const displayName = groupDisplayName(groupName, tc('spellGroup'));

    const totalSpells = calculateTotalSpellsInGroup(levels);

    const GroupIcon = getSpellGroupIcon(group);

    const actions = useSpellGroupActions({
        campaignId,
        groupName: displayName,
        groupId,
    });

    const { menu, renameDialog } = groupRenameParts(actions, {
        groupId,
        groupKey: groupName,
        canEdit,
    });

    const menuActions = menu && [
        {
            label: t('groupActions.rename'),
            icon: Edit,
            onSelect: menu.onRename,
        },
        {
            label: t('groupActions.removeAll'),
            icon: X,
            onSelect: menu.onRemoveAll,
        },
    ];

    return (
        <GroupAccordion
            groupName={groupName}
            canEdit={canEdit}
            renameDialog={renameDialog}
        >
            <GroupAccordionItem
                value={groupName}
                header={{
                    title: displayName,
                    countLabel: t('list.count', { count: totalSpells }),
                    icon: GroupIcon,
                    menuActions,
                }}
                data-tour={tour ? 'libraries.group' : undefined}
            >
                <Accordion
                    type="multiple"
                    defaultValue={levels.map(([level]) => String(level))}
                    className="space-y-2"
                >
                    {levels.length === 0 && (
                        <p className="px-3 py-2 text-sm text-hud-muted">
                            {t('list.emptyGroup')}
                        </p>
                    )}
                    {levels.map(([level, levelSpells], levelIndex) => {
                        return (
                            <SpellLevelAccordion
                                key={level}
                                level={level}
                                spells={levelSpells}
                                campaignId={campaignId}
                                spellGroups={spellGroups}
                                actions={canEdit ? spellActions : undefined}
                                canEdit={canEdit}
                                tour={tour && levelIndex === 0}
                            />
                        );
                    })}
                </Accordion>
            </GroupAccordionItem>
        </GroupAccordion>
    );
}
