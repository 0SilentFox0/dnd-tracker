'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';

import { ChargesFields } from '../magic/ChargesFields';
import { LayerConflicts } from '../magic/LayerConflicts';
import { ManaFields } from '../magic/ManaFields';
import { PayCards } from '../magic/PayCards';
import { PriceTable } from '../magic/PriceTable';
import { RecoveryFields } from '../magic/RecoveryFields';
import { RollFields } from '../magic/RollFields';
import { ScaleFields } from '../magic/ScaleFields';
import { RulesSection } from '../RulesSection';

import { LoadingState } from '@/components/common/states';
import { HudSegmented } from '@/components/hud';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useMagicLayers } from '@/lib/hooks/mechanics';
import { layerFields } from '@/lib/utils/rules/magic-layers/cards';
import { canPaySpells } from '@/lib/utils/rules/magic-layers/paying-scale';

const LayerPreview = dynamic(
    () => import('../magic/LayerPreview').then((m) => m.LayerPreview),
    { loading: () => <LoadingState /> }
);

export function MagicLayersSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rulesBuilder.magic');

    const tr = useTranslations('rules.sections.magicLayers');

    const magic = useMagicLayers(form);

    const { layers, set, readOnly } = magic;

    const fields = layerFields(layers);

    const scales = form.data.scales.list.filter(canPaySpells);

    return (
        <RulesSection mechanic="magicLayers">
            <div className="@container space-y-4 py-3">
                <PayCards
                    value={layers.payment}
                    onChange={(payment) =>
                        set({
                            payment,
                            ...(payment === 'scale' &&
                                !layers.scale &&
                                scales[0] && {
                                    scale: {
                                        id: scales[0].id,
                                        change: 'spend',
                                    },
                                }),
                        })
                    }
                    disabled={readOnly || magic.paymentLocked}
                    hasTable={magic.hasTable}
                />
                {magic.hasCharacters && (
                    <p className="flex gap-2 text-sm text-hud-muted">
                        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {t('locked')}
                    </p>
                )}
                {magic.ready && (
                    <LayerPreview rules={form.data} hero={magic.hero} />
                )}
                <LayerConflicts conflicts={magic.conflicts} />
                {!readOnly && (
                    <>
                        {fields.shortfall && (
                            <div className="space-y-1">
                                <p className="text-sm text-hud-muted">
                                    {tr('shortfall')}
                                </p>
                                <HudSegmented
                                    id="rules-magic-shortfall"
                                    label={tr('shortfall')}
                                    value={layers.shortfall}
                                    options={[
                                        {
                                            value: 'refuse',
                                            label: t('shortfallRefuse'),
                                        },
                                        {
                                            value: 'health',
                                            label: t('shortfallHealth'),
                                        },
                                    ]}
                                    onValueChange={(shortfall) =>
                                        set({ shortfall })
                                    }
                                />
                            </div>
                        )}
                        {fields.scale && (
                            <ScaleFields
                                chosen={layers.scale}
                                scales={scales}
                                locked={magic.paymentLocked}
                                onChange={(scale) => set({ scale })}
                            />
                        )}
                        {fields.prices && (
                            <PriceTable
                                title={tr('prices')}
                                values={layers.prices}
                                range={[0, 99]}
                                onChange={(prices) => set({ prices })}
                            />
                        )}
                        {fields.healthPrices && (
                            <PriceTable
                                title={tr('healthPrices')}
                                values={layers.healthPrices}
                                range={[1, 99]}
                                onChange={(healthPrices) =>
                                    set({ healthPrices })
                                }
                            />
                        )}
                        {fields.mana && (
                            <ManaFields
                                campaignId={form.campaignId}
                                mana={layers.mana}
                                onChange={(mana) => set({ mana })}
                            />
                        )}
                        {fields.charges && (
                            <ChargesFields
                                charges={layers.charges}
                                onChange={(charges) => set({ charges })}
                            />
                        )}
                        {fields.recovery && (
                            <RecoveryFields
                                recovery={layers.recovery}
                                kind={fields.recovery}
                                onChange={(recovery) => set({ recovery })}
                            />
                        )}
                        <RollFields
                            campaignId={form.campaignId}
                            roll={layers.roll}
                            onChange={(roll) => set({ roll })}
                        />
                    </>
                )}
            </div>
        </RulesSection>
    );
}
