'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { ChargesFields } from '../magic/ChargesFields';
import { LayerConflicts } from '../magic/LayerConflicts';
import { ManaFields } from '../magic/ManaFields';
import { PayCards } from '../magic/PayCards';
import { PriceTable } from '../magic/PriceTable';
import { RecoveryFields } from '../magic/RecoveryFields';
import { RollFields } from '../magic/RollFields';
import { ScaleFields } from '../magic/ScaleFields';
import { ShortfallField } from '../magic/ShortfallField';
import { RulesSection } from '../RulesSection';

import { LoadingState } from '@/components/common/states';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useMagicLayers } from '@/lib/hooks/mechanics';
import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';
import { layerFields } from '@/lib/utils/rules/magic-layers/cards';
import { canPaySpells } from '@/lib/utils/rules/magic-layers/paying-scale';
import { switchPayment } from '@/lib/utils/rules/magic-layers/switch-payment';

const LayerPreview = dynamic(
    () => import('../magic/LayerPreview').then((m) => m.LayerPreview),
    { loading: () => <LoadingState /> }
);

const WeightFields = onDemand(
    'rulesWeight',
    () => import('../magic/WeightFields').then((m) => m.WeightFields),
    <LoadingState />
);

/** The controls of the chosen payment */
function LayerFields({
    form,
    magic,
}: {
    form: RulesFormState;
    magic: ReturnType<typeof useMagicLayers>;
}) {
    const tr = useTranslations('rules.sections.magicLayers');

    const { layers, set, ranks } = magic;

    const fields = layerFields(layers);

    const scales = form.data.scales.list.filter(canPaySpells);

    return (
        <>
            {fields.shortfall && (
                <ShortfallField
                    value={layers.shortfall}
                    onChange={(shortfall) => set({ shortfall })}
                />
            )}
            {fields.scale && (
                <ScaleFields
                    chosen={layers.scale}
                    scales={scales}
                    onChange={(scale) => set({ scale })}
                />
            )}
            {fields.prices && (
                <PriceTable
                    title={tr('prices')}
                    values={layers.prices}
                    ranks={ranks}
                    range={[0, 999]}
                    onChange={(prices) => set({ prices })}
                />
            )}
            {fields.healthPrices && (
                <PriceTable
                    title={tr('healthPrices')}
                    values={layers.healthPrices}
                    ranks={ranks}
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
                    ranks={ranks}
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
                ranks={ranks}
                onChange={(roll) => set({ roll })}
            />
        </>
    );
}

export function MagicLayersSection({ form }: { form: RulesFormState }) {
    const magic = useMagicLayers(form);

    const { layers, set, readOnly } = magic;

    const scales = form.data.scales.list.filter(canPaySpells);

    return (
        <RulesSection mechanic="magicLayers">
            <div className="@container space-y-4 py-3">
                <PayCards
                    value={layers.payment}
                    onChange={(payment) =>
                        set(
                            switchPayment(layers, payment, {
                                scaleId: scales[0]?.id,
                                weighing: magic.weighing,
                                stored: form.stored.magicLayers,
                            })
                        )
                    }
                    disabled={readOnly}
                    hasTable={magic.hasTable}
                    weighed={!!magic.weighing}
                />
                {magic.ready && !magic.weighing && (
                    <LayerPreview rules={form.data} hero={magic.hero} />
                )}
                <LayerConflicts conflicts={magic.conflicts} />
                {magic.weighing ? (
                    <WeightFields
                        form={form}
                        magic={magic}
                        weighing={magic.weighing}
                    />
                ) : (
                    !readOnly && <LayerFields form={form} magic={magic} />
                )}
            </div>
        </RulesSection>
    );
}
