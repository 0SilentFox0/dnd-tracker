import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import {
    CHARACTERISTIC_KEYS,
    SPEC_RE,
} from '@/systems/wfrp/rules/characteristics/constants';
import type { Endeavour } from '@/systems/wfrp/rules/downtime/types';

type Earn = Extract<Endeavour, { kind: 'earn' }>;

type Train = Extract<Endeavour, { kind: 'train' }>;

export function EarnParams({
    value,
    onChange,
}: {
    value: Earn;
    onChange(next: Endeavour): void;
}) {
    const t = useTranslations('wfrpDowntime');

    const criminal = value.params.criminal ? { criminal: true as const } : {};

    return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <SelectField
                aria-label={t('params.skill')}
                value={value.params.skill}
                onValueChange={(s) =>
                    onChange({
                        kind: 'earn',
                        params: {
                            ...(s === 'trade'
                                ? { skill: 'trade' as const, spec: '' }
                                : { skill: 'charm' as const }),
                            ...criminal,
                        },
                    })
                }
                options={[
                    { value: 'trade', label: t('params.trade') },
                    { value: 'charm', label: t('params.charm') },
                ]}
                triggerClassName="min-h-11 w-full"
            />
            {value.params.skill === 'trade' && (
                <Input
                    className="min-h-11"
                    aria-label={t('params.spec')}
                    placeholder={t('params.spec')}
                    value={value.params.spec}
                    aria-invalid={!SPEC_RE.test(value.params.spec)}
                    onChange={(e) =>
                        onChange({
                            kind: 'earn',
                            params: {
                                skill: 'trade',
                                spec: e.target.value.toLowerCase(),
                                ...criminal,
                            },
                        })
                    }
                />
            )}
            <SwitchField
                id="earn-criminal"
                className="sm:col-span-2"
                label={t('params.criminal')}
                checked={!!value.params.criminal}
                onCheckedChange={(on) =>
                    onChange({
                        kind: 'earn',
                        params: {
                            ...(value.params.skill === 'trade'
                                ? {
                                      skill: 'trade' as const,
                                      spec: value.params.spec,
                                  }
                                : { skill: 'charm' as const }),
                            ...(on ? { criminal: true as const } : {}),
                        },
                    })
                }
            />
        </div>
    );
}

export function TrainParams({
    value,
    onChange,
    skillOptions,
}: {
    value: Train;
    onChange(next: Endeavour): void;
    skillOptions: { value: string; label: string }[];
}) {
    const t = useTranslations('wfrpDowntime');

    const tc = useTranslations('gameTerms.characteristics');

    return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <SelectField
                aria-label={t('params.trainKind')}
                value={value.params.kind}
                onValueChange={(k) =>
                    onChange({
                        kind: 'train',
                        params:
                            k === 'skill'
                                ? {
                                      kind: 'skill',
                                      key: skillOptions[0]?.value ?? '',
                                  }
                                : {
                                      kind: 'characteristic',
                                      key: CHARACTERISTIC_KEYS[0],
                                  },
                    })
                }
                options={[
                    {
                        value: 'characteristic',
                        label: t('params.characteristic'),
                    },
                    { value: 'skill', label: t('params.skillKind') },
                ]}
                triggerClassName="min-h-11 w-full"
            />
            <SelectField
                aria-label={t('params.trainKey')}
                value={value.params.key}
                onValueChange={(key) =>
                    onChange({
                        kind: 'train',
                        params: { kind: value.params.kind, key },
                    })
                }
                options={
                    value.params.kind === 'skill'
                        ? skillOptions
                        : CHARACTERISTIC_KEYS.map((k) => ({
                              value: k,
                              label: tc(`${k}.short`),
                          }))
                }
                triggerClassName="min-h-11 w-full"
            />
        </div>
    );
}
