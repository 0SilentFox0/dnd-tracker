'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { AbilityListEditor } from '@/components/abilities';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { useCustomMechanics } from '@/lib/hooks/campaigns';
import { useConfirm } from '@/lib/hooks/common';
import type { CustomMechanic } from '@/lib/utils/rules/custom-mechanics';

const AUDIENCES = ['all', 'heroes', 'units'] as const;

export function MechanicEditor({
    campaignId,
    mechanic,
    actions,
}: {
    campaignId: string;
    mechanic: CustomMechanic;
    actions: ReturnType<typeof useCustomMechanics>['actions'];
}) {
    const t = useTranslations('rules.customMechanics');

    const confirm = useConfirm();

    const nameId = `mechanic-${mechanic.id}-name`;

    // the ability carries the same name into the battle log
    const rename = (name: string) =>
        actions.update({
            ...mechanic,
            name,
            ability: { ...mechanic.ability, name },
        });

    const remove = async () => {
        const ok = await confirm({
            title: t('deleteTitle', { name: mechanic.name }),
            destructive: true,
        });

        if (ok) actions.remove(mechanic.id);
    };

    return (
        <div className="space-y-3">
            <div className="space-y-1">
                <Label htmlFor={nameId}>{t('name')}</Label>
                <Input
                    id={nameId}
                    maxLength={60}
                    value={mechanic.name}
                    placeholder={t('namePlaceholder')}
                    aria-invalid={!mechanic.name.trim() || undefined}
                    onChange={(e) => rename(e.target.value)}
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('appliesTo')}</p>
                <HudSegmented
                    id={`mechanic-${mechanic.id}-applies`}
                    label={t('appliesTo')}
                    value={mechanic.appliesTo}
                    options={AUDIENCES.map((value) => ({
                        value,
                        label: t(`appliesToOptions.${value}`),
                    }))}
                    onValueChange={(appliesTo) =>
                        actions.update({ ...mechanic, appliesTo })
                    }
                />
            </div>
            <AbilityListEditor
                display={{ single: true, unnamed: true }}
                campaignId={campaignId}
                value={[mechanic.ability]}
                onChange={([ability]) =>
                    ability && actions.update({ ...mechanic, ability })
                }
            />
            <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-hud-danger"
                onClick={() => void remove()}
            >
                <Trash2 aria-hidden />
                {t('delete')}
            </Button>
        </div>
    );
}
