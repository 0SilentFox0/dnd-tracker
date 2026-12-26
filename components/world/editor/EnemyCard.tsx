'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { EnemyNotesTab, EnemySettingsTab } from './EnemyPageTabs';

import { LocationPagePanel } from '@/components/world/location/LocationPagePanel';
import { MarkerBubble } from '@/components/world/nav/MarkerBubble';
import type { UpdateEnemyData, WorldEnemyPin } from '@/types/campaign/world';

interface EnemyCardProps {
    enemy: WorldEnemyPin;
    actions: {
        onSave(data: UpdateEnemyData): void;
        onDelete(): void | Promise<void>;
        onClose(): void;
    };
    campaignId: string;
    embedded?: boolean;
}

export function EnemyCard({
    enemy,
    actions,
    campaignId,
    embedded = false,
}: EnemyCardProps) {
    const te = useTranslations('world.enemy');

    const { onSave, onDelete, onClose } = actions;

    const [pageOpen, setPageOpen] = useState(false);

    return (
        <>
            <MarkerBubble
                marker={{
                    name: enemy.name,
                    description: null,
                    icon: enemy.icon,
                    kind: 'point',
                    childMapId: null,
                }}
                badge={te('dmOnly')}
                deleteLabel={te('delete')}
                actions={{
                    onOpenPage: () => setPageOpen(true),
                    onDelete,
                    onClose,
                }}
                embedded={embedded}
            />
            <LocationPagePanel
                campaignId={campaignId}
                marker={{
                    id: enemy.id,
                    name: enemy.name,
                    icon: enemy.icon,
                    kind: 'point',
                    subjectKind: 'enemy',
                }}
                open={pageOpen}
                onOpenChange={setPageOpen}
                dm={{
                    notes: <EnemyNotesTab enemy={enemy} onSave={onSave} />,
                    settings: (
                        <EnemySettingsTab
                            enemy={enemy}
                            onSave={onSave}
                            onDelete={onDelete}
                        />
                    ),
                }}
            />
        </>
    );
}
