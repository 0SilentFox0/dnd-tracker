'use client';

import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { UnitAttack as UnitAttackEditor } from '@/components/units/form/attacks/UnitAttack';
import type { Unit, UnitAttack } from '@/types/content/units';

interface UnitAttacksProps {
    formData: Partial<Unit>;
    onChange: (data: Partial<Unit>) => void;
    modifiers: boolean;
}

const defaultAttack: UnitAttack = {
    name: '',
    attackBonus: 0,
    damageDice: '1d6',
    damageType: 'bludgeoning',
};

export function UnitAttacks({
    formData,
    onChange,
    modifiers,
}: UnitAttacksProps) {
    const t = useTranslations('units.attacks');

    const attacks: UnitAttack[] = Array.isArray(formData.attacks)
        ? formData.attacks
        : [];

    const handleAdd = () => {
        onChange({
            attacks: [
                ...attacks,
                { ...defaultAttack, damageType: 'bludgeoning' },
            ],
        });
    };

    const handleChange = (index: number, attack: UnitAttack) => {
        const updated = [...attacks];

        updated[index] = attack;
        onChange({ attacks: updated });
    };

    const handleRemove = (index: number) => {
        const updated = attacks.filter((_, i) => i !== index);

        onChange({ attacks: updated });
    };

    return (
        <HudSection
            title={t('title')}
            panel
            action={
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAdd}
                >
                    {t('add')}
                </Button>
            }
        >
            {attacks.length > 0 ? (
                <div className="ds-list-grid">
                    {attacks.map((attack, index) => (
                        <UnitAttackEditor
                            key={index}
                            attack={attack}
                            modifiers={modifiers}
                            index={index}
                            onChange={(updated) => handleChange(index, updated)}
                            onRemove={() => handleRemove(index)}
                        />
                    ))}
                </div>
            ) : (
                <p className="py-4 text-sm text-muted-foreground">
                    {t('empty')}
                </p>
            )}
        </HudSection>
    );
}
