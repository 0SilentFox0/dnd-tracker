'use client';

import { useTranslations } from 'next-intl';

import { AREA_SIDE_KEYS, SPELL_SIDE_KEYS } from '../../spell-form-defaults';
import { labelOptions } from '../label-options';
import { NumberOrFormulaInput } from '../NumberOrFormulaInput';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Switch } from '@/components/ui/switch';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    castLabel,
    isCastValue,
} from '@/lib/utils/abilities/schema/cast-value';
import { TARGETING_BOUNDS } from '@/lib/utils/spells/model/schema';
import type { SpellTargeting } from '@/types/content/spells';

type GroupTargeting = Extract<SpellTargeting, { kind: 'area' | 'template' }>;

interface GroupTargetFieldsProps {
    targeting: GroupTargeting;
    onChange: (targeting: GroupTargeting) => void;
    id: (name: string) => string;
    variables: string[];
}

export function GroupTargetFields({
    targeting,
    onChange,
    id,
    variables,
}: GroupTargetFieldsProps) {
    const t = useTranslator();

    const tp = useTranslations('spellEditor.power');

    const setSide = (side: string) =>
        onChange(
            targeting.kind === 'template'
                ? { ...targeting, side: side as 'ally' | 'enemy' | 'all' }
                : { ...targeting, side: side as 'ally' | 'enemy' }
        );

    return (
        <>
            <div>
                <Label htmlFor={id('targeting-side')}>
                    {tp(targeting.kind === 'template' ? 'sideNoMap' : 'side')}
                </Label>
                <SelectField
                    id={id('targeting-side')}
                    value={targeting.side}
                    onValueChange={setSide}
                    placeholder={tp('side')}
                    options={labelOptions(
                        t,
                        targeting.kind === 'template'
                            ? SPELL_SIDE_KEYS
                            : AREA_SIDE_KEYS,
                        'spellEditor.power.sides'
                    )}
                />
            </div>
            <div>
                <Label htmlFor={id('targeting-max')}>
                    {tp(
                        targeting.kind === 'template'
                            ? 'maxTargetsNoMap'
                            : 'maxTargets'
                    )}
                </Label>
                {isCastValue(targeting.maxTargets) ? (
                    <p
                        id={id('targeting-max')}
                        className="text-sm text-muted-foreground"
                    >
                        {castLabel(targeting.maxTargets)}
                    </p>
                ) : (
                    <NumberOrFormulaInput
                        id={id('targeting-max')}
                        bounds={{
                            min: TARGETING_BOUNDS.maxTargets[0],
                            max: TARGETING_BOUNDS.maxTargets[1],
                        }}
                        value={targeting.maxTargets}
                        variables={variables}
                        onChange={(v) =>
                            v !== undefined &&
                            onChange({ ...targeting, maxTargets: v })
                        }
                    />
                )}
            </div>
            {targeting.kind === 'area' && (
                <div className="col-span-2 flex items-center gap-2">
                    <Switch
                        id={id('targeting-chain')}
                        checked={!!targeting.chain}
                        onCheckedChange={(on) =>
                            onChange({ ...targeting, chain: on || undefined })
                        }
                    />
                    <Label htmlFor={id('targeting-chain')}>{tp('chain')}</Label>
                </div>
            )}
        </>
    );
}
