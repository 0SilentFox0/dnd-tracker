'use client';

import { useTranslations } from 'next-intl';

import type { FeatSectionProps } from './FeatBasicsTab';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HUD_SELECT_TRIGGER_CLASS, HudSection } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

const numberOrNull = (text: string) => (text === '' ? null : Number(text));

export function FeatIdentitySection({
    data,
    patch,
    advancement,
}: FeatSectionProps) {
    const t = useTranslations('feats');

    const tr = useTranslator();

    return (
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
                            onValueChange={(type) => patch({ type })}
                            options={moduleVocab('featTypes').map(
                                ({ id }) => ({
                                    value: id,
                                    label: tr(`feats.types.${id}`),
                                })
                            )}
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
                                        xpCost: numberOrNull(e.target.value),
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
                                        maxRank: numberOrNull(e.target.value),
                                    })
                                }
                            />
                        </div>
                    </div>
                )}
            </div>
        </HudSection>
    );
}
