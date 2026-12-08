'use client';

import { memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, Edit, Trash2, X } from 'lucide-react';

import { SpellCard } from './card/SpellCard';

import { RenameGroupDialog } from '@/components/common/dialogs/RenameGroupDialog';
import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { groupRenameParts } from '@/components/common/entity/group-rename';
import { Reveal } from '@/components/common/entity/Reveal';
import { HudButton } from '@/components/hud/HudButton';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { groupDisplayName } from '@/lib/constants/ungrouped';
import { useConfirm } from '@/lib/hooks/common';
import { useDeleteSpellsByLevel, useSpellGroupActions } from '@/lib/hooks/spells';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import { calculateTotalSpellsInGroup } from '@/lib/utils/spells/spells';
import type { Spell, SpellGroup } from '@/types/spells';

interface SpellCardActions {
    onRemoveFromGroup: (spellId: string) => void;
    onMoveToGroup: (spellId: string, groupId: string | null) => void;
}

interface SpellGroupSectionProps {
    group: { name: string; levels: [number, Spell[]][] };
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
    level,
    spells,
    campaignId,
    spellGroups,
    actions,
    tour,
}: {
    level: number;
    spells: Spell[];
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
                count: spells.length,
            }),
            confirmLabel: ta('delete'),
            destructive: true,
            onConfirm: () => deleteLevel.mutateAsync(level),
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
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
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

    const heading = (
        <>
            <Icon aria-hidden className="size-6 shrink-0 text-hud-muted" />
            <span className="min-w-0 flex-1">
                <span className="hud-sc block truncate text-lg text-hud-ink">
                    {displayName}
                </span>
                <span className="text-sm text-hud-muted">
                    {t('list.count', { count: total })}
                </span>
            </span>
        </>
    );

    return (
        <section
            data-tour={tour ? 'libraries.group' : undefined}
            className="scroll-mt-24"
        >
            <div className="ds-panel flex items-center gap-2 rounded-xl px-3 py-2">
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
                {menu && (
                    <ActionsMenu
                        label={t('groupActions.menu')}
                        actions={[
                            { label: t('groupActions.rename'), icon: Edit, onSelect: menu.onRename },
                            { label: t('groupActions.removeAll'), icon: X, onSelect: menu.onRemoveAll },
                        ]}
                    />
                )}
            </div>
            <RenameGroupDialog groupName={group.name} {...renameDialog} />
            <Reveal open={open}>
                {levels.length === 0 ? (
                    <p className="pt-2 text-sm text-hud-muted">{t('list.emptyGroup')}</p>
                ) : (
                    <div className="space-y-4 pt-3">
                    {levels.map(([level, spells], index) => (
                        <LevelBlock
                            key={level}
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
