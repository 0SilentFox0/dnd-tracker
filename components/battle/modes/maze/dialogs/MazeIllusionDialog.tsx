'use client';

import { useTranslations } from 'next-intl';

import { MazeIllusionGroup } from './MazeIllusionGroup';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    type IllusionHero,
    useIllusionGroups,
} from '@/lib/hooks/battle/modes/maze';
import type { IllusionGroup } from '@/types/battle-grid';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    heroes: IllusionHero[];
    groups: IllusionGroup[];
    onApply: (groups: IllusionGroup[]) => void;
    onClear: () => void;
}

export function MazeIllusionDialog({
    open,
    onOpenChange,
    campaignId,
    heroes,
    groups,
    onApply,
    onClear,
}: Props) {
    const t = useTranslations('battleDm.maze.illusion');

    const tMaze = useTranslations('battleDm.maze');

    const tActions = useTranslations('common.actions');

    const form = useIllusionGroups({ open, heroes, groups });

    const { rows } = form;

    const submit = (action: () => void) => () => {
        action();
        onOpenChange(false);
    };

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={onOpenChange}
            size="md"
            hud
            title={tMaze('toolbar.illusion')}
            footer={
                <>
                    <Button variant="outline" onClick={submit(onClear)}>
                        {t('restore')}
                    </Button>
                    <Button
                        disabled={!form.ready}
                        onClick={submit(() => onApply(form.toGroups()))}
                    >
                        {t('apply')}
                    </Button>
                </>
            }
        >
            <div className="space-y-4 py-2">
                {rows.map((_, groupIndex) => (
                    <MazeIllusionGroup
                        key={groupIndex}
                        campaignId={campaignId}
                        heroes={heroes}
                        form={form}
                        groupIndex={groupIndex}
                    />
                ))}
                <Button
                    type="button"
                    aria-label={`${tActions('add')} ${rows.length + 1}`}
                    variant="outline"
                    disabled={rows.length >= 8}
                    onClick={form.addGroup}
                >
                    {tActions('add')}
                </Button>
            </div>
        </ResponsiveDialog>
    );
}
