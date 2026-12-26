'use client';

import { useTranslations } from 'next-intl';

import { UnitAttackNumbers } from './UnitAttackNumbers';
import {
    type UnitAttackFieldsProps,
    UnitAttackProfileFields,
} from './UnitAttackProfileFields';

import { WeaponTraitsField } from '@/components/common/fields/WeaponTraitsField';
import { HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

interface UnitAttackProps extends UnitAttackFieldsProps {
    onRemove: () => void;
    modifiers: boolean;
}

export function UnitAttack({
    onRemove,
    modifiers,
    ...fields
}: UnitAttackProps) {
    const { attack, index, onChange } = fields;

    const t = useTranslations('units.attacks');

    const tCommon = useTranslations('common.actions');

    return (
        <HudPanel as="div" className="p-4">
            <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <Label className="text-sm font-medium">
                        {t('heading', { number: index + 1 })}
                    </Label>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onRemove}
                    >
                        {tCommon('delete')}
                    </Button>
                </div>
                <UnitAttackProfileFields {...fields} />
                {modifiers && (
                    <WeaponTraitsField
                        idPrefix={`attack-${index}`}
                        value={attack}
                        onChange={onChange}
                    />
                )}
                <UnitAttackNumbers {...fields} bonus={modifiers} />
            </div>
        </HudPanel>
    );
}
