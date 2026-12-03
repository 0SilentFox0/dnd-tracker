'use client';

import type { SpellMagicFieldsProps } from '@/components/systems/types';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/use-translator';
import {
    attributesOf,
    withFirstAttribute,
} from '@/lib/utils/spells/model/attributes';
import type { DEFAULT_SPELL_MAGIC } from '@/lib/utils/spells/model/form';
import { SPELL_MAGIC_KINDS } from '@/lib/utils/spells/model/schema';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/keys';

const OVERCAST_KEYS = ['none', 'dice', 'targets'] as const;

const IGNORE_KEYS = ['ap', 'tbAp'] as const;

type Magic = typeof DEFAULT_SPELL_MAGIC;

type IgnoreKey = (typeof IGNORE_KEYS)[number];

export function MagicSelects({
    magic,
    set,
    conditions,
    te,
}: {
    magic: Magic;
    set(patch: Partial<Magic>): void;
    conditions: SpellMagicFieldsProps['conditions'];
    te(key: string): string;
}) {
    const t = useTranslator();

    return (
        <>
            <div>
                <Label htmlFor="magic-cn">{te('cn')}</Label>
                <BoundedNumberInput
                    id="magic-cn"
                    min={0}
                    max={30}
                    value={magic.cn}
                    onCommit={(cn) => set({ cn })}
                    className="w-24"
                />
            </div>
            <div>
                <Label htmlFor="magic-kind">{te('kind')}</Label>
                <SelectField
                    id="magic-kind"
                    value={magic.kind}
                    onValueChange={(kind) =>
                        set({ kind: kind as typeof magic.kind })
                    }
                    placeholder={te('kind')}
                    options={SPELL_MAGIC_KINDS.map((k) => ({
                        value: k,
                        label: t(`wfrpMagic.ui.kind.${k}`),
                    }))}
                />
            </div>
            <div>
                <Label htmlFor="magic-overcast">{te('overcast')}</Label>
                <SelectField
                    id="magic-overcast"
                    value={magic.overcast ?? 'none'}
                    onValueChange={(v) =>
                        set({
                            overcast:
                                v === 'none' ? null : (v as 'dice' | 'targets'),
                        })
                    }
                    placeholder={te('overcast')}
                    options={OVERCAST_KEYS.filter(
                        (k) => k !== 'targets' || magic.overcast === 'targets'
                    ).map((k) => ({
                        value: k,
                        label: te(`overcast${k[0].toUpperCase()}${k.slice(1)}`),
                    }))}
                />
            </div>
            <div>
                <Label htmlFor="magic-attribute">{te('attribute')}</Label>
                <SelectField
                    id="magic-attribute"
                    value={attributesOf(magic)[0]?.condition ?? ''}
                    onValueChange={(key) =>
                        set({
                            attribute: withFirstAttribute(
                                magic,
                                key
                                    ? {
                                          ...attributesOf(magic)[0],
                                          condition: key,
                                      }
                                    : undefined
                            ),
                        })
                    }
                    placeholder={te('attribute')}
                    options={conditions.map((c) => ({
                        value: c.key,
                        label: te(`condition.${c.key}`),
                    }))}
                    allowNone
                    noneLabel={te('attributeNone')}
                />
            </div>
            <div>
                <Label htmlFor="magic-ignore">{te('ignore')}</Label>
                <SelectField
                    id="magic-ignore"
                    value={magic.ignore ?? ''}
                    onValueChange={(v) =>
                        set({
                            ignore: (v || undefined) as IgnoreKey | undefined,
                        })
                    }
                    placeholder={te('ignore')}
                    options={IGNORE_KEYS.map((k) => ({
                        value: k,
                        label: te(`ignore_${k}`),
                    }))}
                    allowNone
                    noneLabel={te('ignoreNone')}
                />
            </div>
            <div>
                <Label htmlFor="magic-scale">{te('scale')}</Label>
                <SelectField
                    id="magic-scale"
                    value={magic.scale ?? ''}
                    onValueChange={(v) => set({ scale: v || undefined })}
                    placeholder={te('scale')}
                    options={CHARACTERISTIC_KEYS.map((k) => ({
                        value: k,
                        label: t(`gameTerms.characteristics.${k}.label`),
                    }))}
                    allowNone
                    noneLabel={te('scaleNone')}
                />
            </div>
        </>
    );
}
