'use client';

import { useTranslations } from 'next-intl';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HUD_SELECT_TRIGGER_CLASS, HudSection } from '@/components/hud/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { CHOICE_LIMITS, FEAT_TYPES } from '@/lib/constants/choices';
import { MAX_CLASS_LEVEL } from '@/lib/constants/classes';
import { useTranslator } from '@/lib/i18n/use-translator';
import { toggleItem } from '@/lib/utils/common/collections';
import type { FeatFormData, FeatType } from '@/types/choices';

export function FeatBasicsTab({
    form: { data, set },
    advancement,
}: {
    form: {
        data: FeatFormData;
        set: React.Dispatch<React.SetStateAction<FeatFormData>>;
    };
    advancement: boolean;
}) {
    const t = useTranslations('feats');

    const tg = useTranslator('gameTerms');

    const patch = (next: Partial<FeatFormData>) =>
        set((prev) => ({ ...prev, ...next }));

    const prereq = data.prerequisite;

    const setPrereq = (next: FeatFormData['prerequisite']) =>
        patch({
            prerequisite: Object.fromEntries(
                Object.entries(next).filter(([, v]) => v !== undefined)
            ),
        });

    const scoreAbilities = prereq.scores?.abilities ?? [];

    const toggleAbility = (a: AbilityKey) => {
        const abilities = toggleItem(scoreAbilities, a);

        setPrereq({
            ...prereq,
            scores:
                abilities.length > 0
                    ? { abilities, min: prereq.scores?.min ?? 13 }
                    : undefined,
        });
    };

    return (
        <>
            <HudSection title={t('form.sections.identity')}>
                <div className="ds-fields">
                    <div className="space-y-2">
                        <Label htmlFor="feat-name">{t('form.name')}</Label>
                        <Input
                            id="feat-name"
                            value={data.name}
                            required
                            onChange={(e) => patch({ name: e.target.value })}
                        />
                    </div>
                    <ImageUpload
                        value={data.icon ?? ''}
                        onChange={(icon) => patch({ icon })}
                        label={t('form.icon')}
                        fallbackText={data.name}
                        allowFile={false}
                    />
                    {!advancement && (
                        <div className="space-y-2">
                            <Label htmlFor="feat-type">{t('form.type')}</Label>
                            <SelectField
                                id="feat-type"
                                triggerClassName={HUD_SELECT_TRIGGER_CLASS}
                                value={data.type}
                                onValueChange={(v) =>
                                    patch({ type: v as FeatType })
                                }
                                options={FEAT_TYPES.map((type) => ({
                                    value: type,
                                    label: t(`types.${type}`),
                                }))}
                            />
                        </div>
                    )}
                    {advancement && (
                        <div className="ds-fields ds-fields--num ds-span">
                            <div className="space-y-2">
                                <Label htmlFor="feat-xp-cost">
                                    {t('form.xpCost')}
                                </Label>
                                <Input
                                    id="feat-xp-cost"
                                    type="number"
                                    min={0}
                                    value={data.xpCost ?? ''}
                                    onChange={(e) =>
                                        patch({
                                            xpCost:
                                                e.target.value === ''
                                                    ? null
                                                    : Number(e.target.value),
                                        })
                                    }
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="feat-max-rank">
                                    {t('form.maxRank')}
                                </Label>
                                <Input
                                    id="feat-max-rank"
                                    type="number"
                                    min={1}
                                    max={20}
                                    value={data.maxRank ?? ''}
                                    onChange={(e) =>
                                        patch({
                                            maxRank:
                                                e.target.value === ''
                                                    ? null
                                                    : Number(e.target.value),
                                        })
                                    }
                                />
                            </div>
                        </div>
                    )}
                </div>
            </HudSection>
            <HudSection title={t('form.prerequisites')}>
                <div className="ds-fields">
                    <fieldset className="ds-span space-y-2">
                        <legend className="sr-only">
                            {t('form.prerequisites')}
                        </legend>
                        {!advancement && (
                            <>
                                <Label
                                    variant="plain"
                                    className="flex items-center gap-2 text-sm"
                                >
                                    {t('form.minLevel')}
                                    <Input
                                        type="number"
                                        min={1}
                                        max={MAX_CLASS_LEVEL}
                                        className="w-20"
                                        value={prereq.level ?? ''}
                                        onChange={(e) =>
                                            setPrereq({
                                                ...prereq,
                                                level: e.target.value
                                                    ? Number(e.target.value)
                                                    : undefined,
                                            })
                                        }
                                    />
                                </Label>
                                <div className="flex flex-wrap items-center gap-3 text-sm">
                                    <span>{t('form.scoreMin')}</span>
                                    <Input
                                        type="number"
                                        min={1}
                                        max={CHOICE_LIMITS.max}
                                        className="w-20"
                                        aria-label={t('form.scoreMinAria')}
                                        disabled={scoreAbilities.length === 0}
                                        value={prereq.scores?.min ?? 13}
                                        onChange={(e) =>
                                            prereq.scores &&
                                            setPrereq({
                                                ...prereq,
                                                scores: {
                                                    ...prereq.scores,
                                                    min:
                                                        Number(
                                                            e.target.value
                                                        ) || 13,
                                                },
                                            })
                                        }
                                    />
                                    {ABILITY_KEYS.map((a) => (
                                        <Label
                                            variant="plain"
                                            key={a}
                                            className="flex items-center gap-1"
                                        >
                                            <Checkbox
                                                checked={scoreAbilities.includes(
                                                    a
                                                )}
                                                onCheckedChange={() =>
                                                    toggleAbility(a)
                                                }
                                            />
                                            {tg(`abilities.${a}.label`)}
                                        </Label>
                                    ))}
                                </div>
                            </>
                        )}
                        <Input
                            aria-label={t('form.prereqText')}
                            placeholder={t('form.prereqTextPlaceholder')}
                            value={prereq.text ?? ''}
                            onChange={(e) =>
                                setPrereq({
                                    ...prereq,
                                    text: e.target.value || undefined,
                                })
                            }
                        />
                    </fieldset>
                    <Label
                        variant="plain"
                        className="ds-span flex items-center gap-2 text-sm"
                    >
                        <Checkbox
                            checked={data.repeatable}
                            onCheckedChange={(on) =>
                                patch({ repeatable: on === true })
                            }
                        />
                        {t('form.repeatable')}
                    </Label>
                </div>
            </HudSection>
            <HudSection title={t('form.description')}>
                <div className="ds-fields">
                    <div className="ds-span space-y-2">
                        <Label htmlFor="feat-description" className="sr-only">
                            {t('form.description')}
                        </Label>
                        <Textarea
                            id="feat-description"
                            rows={6}
                            value={data.description ?? ''}
                            onChange={(e) =>
                                patch({ description: e.target.value || null })
                            }
                        />
                    </div>
                </div>
            </HudSection>
        </>
    );
}
