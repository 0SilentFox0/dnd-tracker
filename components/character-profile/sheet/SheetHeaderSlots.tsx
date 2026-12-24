'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';

import { useProfile } from '../ProfileContext';
import { DmRestActions } from '../rest/DmRestActions';
import { LevelUpBadge } from './LevelUpBadge';

import { Button } from '@/components/ui/button';

export function SheetBadges({
    hideProgression,
    PendingPicks,
    onLevelUp,
}: {
    hideProgression: boolean;
    PendingPicks?: ComponentType;
    onLevelUp: () => void;
}) {
    const { sheet } = useProfile();

    return (
        <>
            {!hideProgression && sheet.progression && (
                <LevelUpBadge
                    free={sheet.progression.freePoints}
                    onOpen={onLevelUp}
                />
            )}
            {PendingPicks && <PendingPicks />}
        </>
    );
}

export function SheetDmActions({ onEdit }: { onEdit: () => void }) {
    const tc = useTranslations('common.actions');

    return (
        <>
            <Button type="button" size="sm" variant="outline" onClick={onEdit}>
                <Pencil aria-hidden className="size-4" />
                {tc('edit')}
            </Button>
            <DmRestActions />
        </>
    );
}
