'use client';

import { FieldRenderer } from '@/components/abilities/fields/FieldRenderer';
import { Disclosure } from '@/components/ui/disclosure';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { LocalizedFieldMeta } from '@/lib/utils/abilities/registry/fields';
import type {
    SpellCastingTime,
    SpellLimits,
} from '@/lib/utils/spells/model/schema';

const RECHARGE = ['4', '5', '6'] as const;

const NUMBER_FIELDS = [
    'perTurn',
    'perRound',
    'perBattle',
    'cooldownRounds',
] as const;

interface Props {
    casting: SpellCastingTime | undefined;
    onChange: (casting: SpellCastingTime | undefined) => void;
}

export function SpellLimitsFields({ casting, onChange }: Props) {
    const t = useTranslator();

    const limits = casting?.limits;

    const set = (next: SpellLimits) => {
        const clean = Object.fromEntries(
            Object.entries(next).filter(([, v]) => v !== undefined)
        ) as SpellLimits;

        const { limits: _old, ...rest } = casting ?? {};

        const merged = Object.keys(clean).length
            ? { ...rest, limits: clean }
            : rest;

        onChange(Object.keys(merged).length ? merged : undefined);
    };

    const fields: LocalizedFieldMeta[] = NUMBER_FIELDS.filter(
        (name) => !(name === 'perBattle' && limits?.recharge)
    ).map((name) => ({
        name,
        label: t(`spellEditor.limits.${name}`),
        input: 'number',
        optional: true,
    }));

    return (
        <div className="ds-span" data-testid="spell-limits">
            <Disclosure
                defaultOpen={!!limits}
                triggerClassName="text-sm font-medium"
                summary={t('spellEditor.limits.title')}
            >
                <div className="ds-fields mt-2 [&>*]:min-w-0">
                    {fields.map((meta) => (
                        <div key={meta.name}>
                            <Label htmlFor={`spell-limit-${meta.name}`}>
                                {meta.label}
                            </Label>
                            <FieldRenderer
                                meta={{ ...meta, label: '' }}
                                path={`spell-limit-${meta.name}`}
                                value={limits?.[meta.name as keyof SpellLimits]}
                                onChange={(v) =>
                                    set({
                                        ...limits,
                                        [meta.name]: v,
                                    })
                                }
                            />
                        </div>
                    ))}
                    <div>
                        <Label htmlFor="spell-limit-recharge">
                            {t('spellEditor.limits.recharge')}
                        </Label>
                        <SelectField
                            id="spell-limit-recharge"
                            value={String(limits?.recharge ?? 'none')}
                            onValueChange={(v) => {
                                const { perBattle: _dropped, ...others } =
                                    limits ?? {};

                                set(
                                    v === 'none'
                                        ? { ...limits, recharge: undefined }
                                        : {
                                              ...others,
                                              recharge: Number(
                                                  v
                                              ) as SpellLimits['recharge'],
                                          }
                                );
                            }}
                            options={[
                                {
                                    value: 'none',
                                    label: t('spellEditor.limits.rechargeNone'),
                                },
                                ...RECHARGE.map((n) => ({
                                    value: n,
                                    label: `${n}–6`,
                                })),
                            ]}
                        />
                    </div>
                </div>
            </Disclosure>
        </div>
    );
}
