'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { WandSparkles } from 'lucide-react';

import { NumberField } from '../NumberField';
import { ManaFields } from './ManaFields';
import { RecoveryFields } from './RecoveryFields';

import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import type { MagicLayersState } from '@/lib/hooks/mechanics';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    fictionalHero,
    layerExample,
    weightExamples,
} from '@/lib/utils/rules/magic-layers/cards';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { RuleSystemSpellWeight } from '@/lib/utils/rules/systems/types';

const RATE_RANGE: [number, number] = [0.25, 10];

type Weight = MagicLayersRules['weight'];

interface WeightProps {
    form: RulesFormState;
    magic: MagicLayersState;
    weighing: RuleSystemSpellWeight;
}

/** The example caster and what a few weights cost */
function WeightPreview({ form, magic, weighing }: WeightProps) {
    const t = useTranslations('rulesWeight');

    const tm = useTranslations('rulesBuilder.magic');

    const tx = useTranslator();

    const [casted, setCasted] = useState(false);

    const hero = magic.hero ?? fictionalHero(tm('preview.heroName'));

    const pool = magic.layers.mana.name || tm('manaDefaultName');

    const { summary, cast } = layerExample(form.data, hero, pool);

    const weight = tx(weighing.label);

    const rows = weightExamples(form.data)
        .map((r) => `${r.weight} → ${r.price}`)
        .join(' · ');

    return (
        <aside className="space-y-2 rounded-lg border border-hud-accent/15 p-3 text-sm">
            <h3 className="hud-book text-lg text-hud-ink">
                {tm('preview.title')}
            </h3>
            <p className="text-hud-ink">
                {t('preview.mana', {
                    ...(summary.values as Record<
                        'name' | 'pool' | 'max' | 'amount' | 'price' | 'count',
                        string
                    >),
                    weight,
                })}
            </p>
            <p className="text-hud-muted">
                {weight} {rows}
            </p>
            <p className="text-hud-muted">{tm('balanceNote')}</p>
            {cast && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCasted(true)}
                >
                    <WandSparkles aria-hidden />
                    {tm('preview.cast')}
                </Button>
            )}
            {cast && casted && (
                <p aria-live="polite" className="text-hud-ink">
                    {tx(cast.key, cast.values)}
                </p>
            )}
        </aside>
    );
}

/** The fields of mana in a base that prices a spell by its own weight */
export function WeightFields(props: WeightProps) {
    const { form, magic, weighing } = props;

    const t = useTranslations('rulesWeight');

    const tm = useTranslations('rulesBuilder.magic');

    const ts = useTranslations('rules.sections.magicLayers');

    const tx = useTranslator();

    const { layers, set } = magic;

    if (layers.payment !== 'mana') return null;

    const weight = tx(weighing.label);

    const setWeight = (patch: Partial<Weight>) =>
        set({ weight: { ...layers.weight, ...patch } });

    return (
        <>
            <WeightPreview {...props} />
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{ts('shortfall')}</p>
                <HudSegmented
                    id="rules-magic-shortfall"
                    label={ts('shortfall')}
                    value={layers.shortfall}
                    options={[
                        { value: 'refuse', label: tm('shortfallRefuse') },
                        { value: 'health', label: tm('shortfallHealth') },
                    ]}
                    onValueChange={(shortfall) => set({ shortfall })}
                />
            </div>
            <NumberField
                label={t('rate', { weight })}
                value={layers.weight.perUnit}
                range={RATE_RANGE}
                decimal
                onCommit={(perUnit) => setWeight({ perUnit })}
            />
            {layers.shortfall === 'health' && (
                <NumberField
                    label={t('healthRate', { weight })}
                    value={layers.weight.healthPerUnit}
                    range={RATE_RANGE}
                    decimal
                    onCommit={(healthPerUnit) => setWeight({ healthPerUnit })}
                />
            )}
            <ManaFields
                campaignId={form.campaignId}
                mana={layers.mana}
                defaultMax={weighing.defaultMax.formula}
                onChange={(mana) => set({ mana })}
            />
            <p className="text-sm text-hud-muted">{t('testSet')}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-hud-ink">{t('testFail')}</p>
                <SelectField
                    aria-label={t('testFail')}
                    className="w-44"
                    value={layers.weight.testFail}
                    options={[
                        { value: 'full', label: tm('costFull') },
                        { value: 'half', label: tm('costHalf') },
                        { value: 'none', label: tm('costNone') },
                    ]}
                    onValueChange={(testFail) =>
                        setWeight({ testFail: testFail as Weight['testFail'] })
                    }
                />
            </div>
            <RecoveryFields
                recovery={layers.recovery}
                kind="mana"
                restNote={t('rest')}
                onChange={(recovery) => set({ recovery })}
            />
        </>
    );
}
