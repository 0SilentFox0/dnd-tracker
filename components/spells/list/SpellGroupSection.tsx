'use client';

import { memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Edit, Trash2, X } from 'lucide-react';

import { SpellCard } from './card/SpellCard';

import { RenameGroupDialog } from '@/components/common/dialogs/RenameGroupDialog';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { groupRenameParts } from '@/components/common/entity/groups/group-rename';
import { Reveal } from '@/components/common/entity/Reveal';
import { GroupHeader } from '@/components/common/rail/GroupHeader';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { groupDisplayName } from '@/lib/constants/content/ungrouped';
import { useConfirm } from '@/lib/hooks/common';
import { useDeleteSpellsByLevel, useSpellGroupActions } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import { calculateTotalSpellsInGroup } from '@/lib/utils/spells/spells';
import type { SpellGroup } from '@/types/content/spells';

interface SpellCardActions {
    onRemoveFromGroup: (spellId: string) => void;
    onMoveToGroup: (spellId: string, groupId: string | null) => void;
}

interface SpellGroupSectionProps {
    group: { name: string; levels: [number, SpellListRow[]][] };
    campaignId: string;
    spellGroups: SpellGroup[];
    open: boolean;
    levelFilter: number | null;
    actions: {
        onToggle?: () => void;
        onRemoveFromGroup: (spellId: string) => void;
        onMoveToGroup: (spellId: string, groupId: string | null) => void;
    };
    tour?: boolean;
}

function LevelBlock({
    groupName,
    level,
    spells,
    campaignId,
    spellGroups,
    actions,
    tour,
}: {
    groupName: string;
    level: number;
    spells: SpellListRow[];
    campaignId: string;
    spellGroups: SpellGroup[];
    actions: SpellCardActions;
    tour: boolean;
}) {
    const t = useTranslations('spells.list');

    const ta = useTranslations('common.actions');

    const tg = useTranslator('gameTerms');

    const confirm = useConfirm();

    const deleteLevel = useDeleteSpellsByLevel(campaignId);

    const levelLabel = tg(`spellLevels.${level}`);

    const handleDelete = () =>
        confirm({
            title: t('deleteLevel.title'),
            description: t('deleteLevel.description', {
                level: levelLabel,
                group: groupName,
                count: spells.length,
            }),
            confirmLabel: ta('delete'),
            destructive: true,
            onConfirm: () =>
                deleteLevel.mutateAsync({
                    level,
                    spellIds: spells.map((spell) => spell.id),
                }),
        });

    return (
        <div className="space-y-3">
            <div
                className="flex items-center gap-2 border-b border-hud-rule pb-1"
                data-tour={tour ? 'libraries.level' : undefined}
            >
                <h4 className="hud-label flex-1">{levelLabel}</h4>
                <HudPill>{spells.length}</HudPill>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    title={t('deleteLevel.tooltip')}
                    aria-label={t('deleteLevel.tooltip')}
                    onClick={() => void handleDelete()}
                >
                    <Trash2 className="size-4" />
                </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
                {spells.map((spell, i) => (
                    <SpellCard
                        key={spell.id}
                        spell={spell}
                        campaignId={campaignId}
                        spellGroups={spellGroups}
                        actions={actions}
                        data-tour={tour && i === 0 ? 'libraries.card' : undefined}
                    />
                ))}
            </div>
        </div>
    );
}

export const SpellGroupSection = memo(function SpellGroupSection({
    group,
    campaignId,
    spellGroups,
    open,
    levelFilter,
    actions,
    tour = false,
}: SpellGroupSectionProps) {
    const t = useTranslations('spells');

    const tc = useTranslations('gameTerms.ungrouped');

    const record = spellGroups.find((g) => g.name === group.name);

    const displayName = groupDisplayName(group.name, tc('spellGroup'));

    const total = calculateTotalSpellsInGroup(group.levels);

    const Icon = getSpellGroupIcon(record);

    const groupActions = useSpellGroupActions({
        campaignId,
        groupName: displayName,
        groupId: record?.id,
    });

    const { menu, renameDialog } = groupRenameParts(groupActions, {
        groupId: record?.id,
        groupKey: group.name,
    });

    const { onRemoveFromGroup, onMoveToGroup } = actions;

    const cardActions = useMemo(
        () => ({ onRemoveFromGroup, onMoveToGroup }),
        [onRemoveFromGroup, onMoveToGroup]
    );

    const levels =
        levelFilter === null
            ? group.levels
            : group.levels.filter(([level]) => level === levelFilter);

    return (
        <section
            data-tour={tour ? 'libraries.group' : undefined}
            className="scroll-mt-24"
        >
            <GroupHeader
                icon={<Icon aria-hidden className="size-6 shrink-0 text-hud-muted" />}
                title={displayName}
                subtitle={t('list.count', { count: total })}
                open={open}
                onToggle={actions.onToggle}
                trailing={
                    menu && (
                        <ActionsMenu
                            label={t('groupActions.menu')}
                            actions={[
                                { label: t('groupActions.rename'), icon: Edit, onSelect: menu.onRename },
                                { label: t('groupActions.removeAll'), icon: X, onSelect: menu.onRemoveAll },
                            ]}
                        />
                    )
                }
            />
            <RenameGroupDialog groupName={group.name} {...renameDialog} />
            <Reveal open={open}>
                {levels.length === 0 ? (
                    <p className="pt-2 text-sm text-hud-muted">{t('list.emptyGroup')}</p>
                ) : (
                    <div className="space-y-4 pt-3">
                    {levels.map(([level, spells], index) => (
                        <LevelBlock
                            key={level}
                            groupName={displayName}
                            level={level}
                            spells={spells}
                            campaignId={campaignId}
                            spellGroups={spellGroups}
                            actions={cardActions}
                            tour={tour && index === 0}
                        />
                    ))}
                    </div>
                )}
            </Reveal>
        </section>
    );
});
