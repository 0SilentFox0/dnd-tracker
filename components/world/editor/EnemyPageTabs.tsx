'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { MarkerIconGrid } from './maps/MapFieldParts';
import { QuietDeleteButton } from './panels/WorldPanelHeader';

import { ColorSwatch } from '@/components/common/fields/ColorSwatch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    DEFAULT_ENEMY_COLOR,
    WORLD_DM_NOTE_MAX,
    WORLD_NAME_MAX,
} from '@/lib/constants/campaign/world';
import { useDebouncedCommit, useSyncedState } from '@/lib/hooks/common';
import { useCommittedName } from '@/lib/hooks/world';
import type { UpdateEnemyData, WorldEnemyPin } from '@/types/campaign/world';

interface EnemyTabProps {
    enemy: WorldEnemyPin;
    onSave(data: UpdateEnemyData): void;
}

export function EnemyNotesTab({ enemy, onSave }: EnemyTabProps) {
    const te = useTranslations('world.enemy');

    const [note, setNote] = useSyncedState(enemy.dmNote ?? '');

    return (
        <Textarea
            aria-label={te('note')}
            placeholder={te('notePlaceholder')}
            rows={6}
            maxLength={WORLD_DM_NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
                const next = note.trim();

                if (next !== (enemy.dmNote ?? '')) onSave({ dmNote: next });
            }}
        />
    );
}

export function EnemySettingsTab({
    enemy,
    onSave,
    onDelete,
}: EnemyTabProps & { onDelete(): void | Promise<void> }) {
    const te = useTranslations('world.enemy');

    const { name, setName, commitName } = useCommittedName(enemy.name, (next) =>
        onSave({ name: next })
    );

    const [color, setColor] = useState(enemy.color ?? DEFAULT_ENEMY_COLOR);

    const colorCommit = useDebouncedCommit((next: string) =>
        onSave({ color: next })
    );

    return (
        <div className="world-fields space-y-4 text-base text-hud-ink">
            <Input
                aria-label={te('name')}
                maxLength={WORLD_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            <MarkerIconGrid
                aria-label={te('icon')}
                value={enemy.icon}
                cellClassName="h-11"
                onPick={(icon) => onSave({ icon })}
            />
            <div className="flex items-center gap-3">
                <ColorSwatch
                    color={color}
                    label={te('color')}
                    className="size-10 pointer-coarse:size-11"
                    onChange={(next) => {
                        setColor(next);
                        colorCommit.schedule(next);
                    }}
                />
                {te('color')}
            </div>
            <QuietDeleteButton
                label={te('delete')}
                onClick={() => void onDelete()}
            />
        </div>
    );
}
