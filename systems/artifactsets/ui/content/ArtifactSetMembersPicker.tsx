'use client';

import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
    ARTIFACT_SLOT_VALUES,
    type ArtifactSlot,
} from '@/lib/constants/content/artifacts';
import type { ArtifactListItem } from '@/types/content/artifacts';

export interface ArtifactSetMembersPickerProps {
    artifacts: ArtifactListItem[];
    selectedIds: Set<string>;
    onToggle: (artifactId: string) => void;
}

export function ArtifactSetMembersPicker({
    artifacts,
    selectedIds,
    onToggle,
}: ArtifactSetMembersPickerProps) {
    const t = useTranslations('artifacts');

    return (
        <HudSection title={t('sets.members.title')} className="space-y-3" panel>
            <p className="text-xs text-muted-foreground">
                {t('sets.members.hint')}
            </p>
            <div className="ds-list-grid">
                {artifacts.length === 0 ? (
                    <p className="ds-span p-4 text-sm text-muted-foreground">
                        {t('sets.members.empty')}
                    </p>
                ) : (
                    artifacts.map((a) => (
                        <Label
                            variant="plain"
                            key={a.id}
                            className="ds-interactive flex cursor-pointer items-center gap-3 rounded-lg border border-hud-rule p-3 hover:bg-hud-raised"
                        >
                            <Checkbox
                                checked={selectedIds.has(a.id)}
                                onCheckedChange={() => onToggle(a.id)}
                            />
                            <span className="flex-1 text-sm">
                                <span className="font-medium">{a.name}</span>
                                <span className="text-muted-foreground">
                                    {' '}
                                    —{' '}
                                    {(
                                        ARTIFACT_SLOT_VALUES as readonly string[]
                                    ).includes(a.slot)
                                        ? t(`slots.${a.slot as ArtifactSlot}`)
                                        : a.slot}
                                </span>
                            </span>
                        </Label>
                    ))
                )}
            </div>
        </HudSection>
    );
}
