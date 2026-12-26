'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { ClassFeaturesEditor } from './ClassFeaturesEditor';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ClassColumn, Subclass } from '@/systems/d20/types/classes';

interface SubclassSectionProps {
    campaignId: string;
    subclass: Subclass;
    classColumns: readonly ClassColumn[];
    actions: {
        patch: (id: string, patch: Partial<Subclass>) => void;
        remove: (id: string) => void;
        report: (id: string, errorCount: number) => void;
    };
}

export function SubclassSection({
    campaignId,
    subclass,
    classColumns,
    actions,
}: SubclassSectionProps) {
    const t = useTranslations('classes');

    return (
        <HudSection
            panel
            title={
                <span className="flex items-center gap-2">
                    <EntityIcon
                        src={subclass.icon}
                        name={subclass.name}
                        size={24}
                        className="size-6 rounded-sm text-xs"
                    />
                    {subclass.name || t('subclasses.newSubclass')}
                </span>
            }
            action={
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t('subclasses.remove', {
                        name: subclass.name,
                    })}
                    onClick={() => actions.remove(subclass.id)}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            }
        >
            <div className="space-y-3">
                <ImageUpload
                    value={subclass.icon ?? ''}
                    onChange={(icon) =>
                        actions.patch(subclass.id, { icon: icon || null })
                    }
                    label={t('basics.icon')}
                    fallbackText={subclass.name}
                    allowFile={false}
                />
                <Input
                    aria-label={t('subclasses.nameLabel')}
                    value={subclass.name}
                    required
                    onChange={(e) =>
                        actions.patch(subclass.id, { name: e.target.value })
                    }
                    placeholder={t('subclasses.nameLabel')}
                />
                <ClassFeaturesEditor
                    campaignId={campaignId}
                    value={subclass.features}
                    onChange={(features) =>
                        actions.patch(subclass.id, { features })
                    }
                    onValidityChange={(_, n) => actions.report(subclass.id, n)}
                    classColumns={classColumns}
                />
            </div>
        </HudSection>
    );
}
