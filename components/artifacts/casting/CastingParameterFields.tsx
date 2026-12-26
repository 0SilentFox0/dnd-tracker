'use client';

import { useTranslations } from 'next-intl';

import { HUD_SELECT_TRIGGER_CLASS } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { MONSTER_CREATURE_TYPES } from '@/lib/constants/content/monster';
import type { ItemStats } from '@/lib/utils/items/item-stats';

const PARAM_OPTIONS = {
    damageType: [
        'acid',
        'cold',
        'fire',
        'force',
        'lightning',
        'necrotic',
        'poison',
        'psychic',
        'radiant',
        'thunder',
        'bludgeoning',
        'piercing',
        'slashing',
    ],
    creatureType: [...MONSTER_CREATURE_TYPES],
};

type CastingParameter = ItemStats['parameter'];

interface CastingParameterFieldsProps {
    parameter: CastingParameter;
    onChange: (parameter: CastingParameter) => void;
}

export function CastingParameterFields({
    parameter,
    onChange,
}: CastingParameterFieldsProps) {
    const t = useTranslations('artifacts.casting');

    const chosen = (key: string) =>
        !!parameter?.options.some((o) => o.key === key);

    const toggle = (key: string) => {
        if (!parameter) return;

        const options = chosen(key)
            ? parameter.options.filter((o) => o.key !== key)
            : [...parameter.options, { key, label: key }];

        if (options.length) onChange({ ...parameter, options });
    };

    return (
        <>
            <Label variant="plain" className="block text-xs">
                {t('parameter')}
                <SelectField
                    aria-label={t('parameterAria')}
                    triggerClassName={HUD_SELECT_TRIGGER_CLASS}
                    value={parameter?.kind ?? ''}
                    onValueChange={(v) => {
                        const kind = v as 'damageType' | 'creatureType' | '';

                        const key = kind === 'damageType' ? 'fire' : 'dragon';

                        onChange(
                            kind
                                ? { kind, options: [{ key, label: key }] }
                                : undefined
                        );
                    }}
                    allowNone
                    noneLabel={t('noParameter')}
                    options={[
                        { value: 'damageType', label: t('damageType') },
                        { value: 'creatureType', label: t('creatureType') },
                    ]}
                />
            </Label>
            {parameter && (
                <div className="flex flex-wrap gap-1">
                    {PARAM_OPTIONS[parameter.kind].map((key) => (
                        <Button
                            key={key}
                            type="button"
                            variant={chosen(key) ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => toggle(key)}
                        >
                            {key}
                        </Button>
                    ))}
                </div>
            )}
        </>
    );
}
