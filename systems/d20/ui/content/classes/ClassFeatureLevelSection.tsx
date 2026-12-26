'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { AbilityListEditor } from '@/components/abilities';
import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { featureChoices } from '@/systems/d20/rules/choices/rows';
import type { Choice } from '@/systems/d20/types/choices';
import type { ClassColumn, ClassFeature } from '@/systems/d20/types/classes';
import { ChoiceListEditor } from '@/systems/d20/ui/hero/choices/editor/ChoiceListEditor';
import type { Ability } from '@/types/abilities';

interface ClassFeatureLevelSectionProps {
    campaignId: string;
    feature: ClassFeature;
    classColumns?: readonly ClassColumn[];
    actions: {
        remove: (level: number) => void;
        setAbilities: (level: number, abilities: Ability[]) => void;
        setChoices: (level: number, choices: Choice[]) => void;
        reportLevel: (key: string, count: number) => void;
    };
}

export function ClassFeatureLevelSection({
    campaignId,
    feature,
    classColumns,
    actions,
}: ClassFeatureLevelSectionProps) {
    const t = useTranslations('classes');

    return (
        <HudSection
            panel
            title={t('features.level', { level: feature.level })}
            action={
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t('features.removeLevel', {
                        level: feature.level,
                    })}
                    onClick={() => actions.remove(feature.level)}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            }
        >
            <div className="ds-list-grid">
                <AbilityListEditor
                    campaignId={campaignId}
                    value={feature.abilities}
                    onChange={(abilities) =>
                        actions.setAbilities(feature.level, abilities)
                    }
                    onValidityChange={(_, n) =>
                        actions.reportLevel(String(feature.level), n)
                    }
                    classColumns={classColumns}
                    display={{ withIcon: true }}
                />
                <div className="space-y-2">
                    <p className="hud-sc text-xs text-hud-muted">
                        {t('features.choices')}
                    </p>
                    <ChoiceListEditor
                        campaignId={campaignId}
                        owner="class"
                        value={featureChoices(feature)}
                        onChange={(choices) =>
                            actions.setChoices(feature.level, choices)
                        }
                        classColumns={classColumns}
                        onValidityChange={(_, n) =>
                            actions.reportLevel(`choices-${feature.level}`, n)
                        }
                    />
                </div>
            </div>
        </HudSection>
    );
}
