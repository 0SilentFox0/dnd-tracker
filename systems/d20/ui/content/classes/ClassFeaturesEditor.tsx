'use client';

import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { ClassFeatureLevelSection } from './ClassFeatureLevelSection';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { HudChipTabs } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { useClassFeaturesEditor } from '@/systems/d20/hooks/classes/useClassFeaturesEditor';
import type { ClassColumn, ClassFeature } from '@/systems/d20/types/classes';

interface ClassFeaturesEditorProps {
    campaignId: string;
    value: ClassFeature[];
    onChange: (next: ClassFeature[]) => void;
    onValidityChange?: (ok: boolean, errorCount: number) => void;
    classColumns?: readonly ClassColumn[];
}

export function ClassFeaturesEditor({
    campaignId,
    value,
    onChange,
    onValidityChange,
    classColumns,
}: ClassFeaturesEditorProps) {
    const t = useTranslations('classes');

    const editor = useClassFeaturesEditor(value, onChange, onValidityChange);

    const { free, next, sorted, current, hasErrors } = editor;

    return (
        <div className="space-y-4">
            {sorted.length > 0 && (
                <HudChipTabs
                    ariaLabel={t('features.levelsNav')}
                    items={sorted.map((f) => ({
                        key: String(f.level),
                        active: f.level === current,
                        onSelect: () => editor.setActive(f.level),
                        label: (
                            <span className="flex items-center gap-1.5">
                                {f.level}
                                {hasErrors(f.level) && (
                                    <span
                                        role="img"
                                        aria-label={t('features.hasErrors')}
                                        className="size-1.5 rounded-full bg-hud-bad"
                                    />
                                )}
                            </span>
                        ),
                    }))}
                />
            )}

            {sorted.map((feature) => (
                <div key={feature.level} hidden={feature.level !== current}>
                    <ClassFeatureLevelSection
                        campaignId={campaignId}
                        feature={feature}
                        classColumns={classColumns}
                        actions={editor}
                    />
                </div>
            ))}

            {free.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    <SelectField
                        aria-label={t('features.levelToAdd')}
                        triggerClassName={`${HUD_SELECT_TRIGGER_CLASS} w-auto`}
                        value={String(next ?? '')}
                        onValueChange={(v) => editor.setPicked(Number(v))}
                        options={free.map((l) => ({
                            value: String(l),
                            label: String(l),
                        }))}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={editor.add}
                    >
                        <Plus className="h-4 w-4" />
                        {t('features.addLevel')}
                    </Button>
                </div>
            )}
        </div>
    );
}
