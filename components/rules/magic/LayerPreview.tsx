'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { WandSparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    fictionalHero,
    layerExample,
} from '@/lib/utils/rules/magic-layers/cards';
import { failPercent, rollBonusOf } from '@/lib/utils/rules/magic-layers/roll';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export function LayerPreview({
    rules,
    hero,
}: {
    rules: Ruleset;
    hero?: BattleParticipant;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const tx = useTranslator();

    const [casted, setCasted] = useState(false);

    const shown = hero ?? fictionalHero(t('preview.heroName'));

    const layers = rules.magicLayers;

    const scale =
        layers.payment === 'scale'
            ? rules.scales.list.find((s) => s.id === layers.scale?.id)
            : undefined;

    const scaleName = scale && scaleLabel(scale);

    const pool = scaleName
        ? typeof scaleName === 'string'
            ? scaleName
            : tx(scaleName.message)
        : layers.mana.name || t('manaDefaultName');

    const { spellLevel, summary, cast } = layerExample(rules, shown, pool);

    const percent = failPercent(
        layers.roll,
        rollBonusOf(rules, shown),
        spellLevel
    );

    const spell = t('priceLevel', { level: spellLevel });

    const line = cast && tx.has(cast.key) ? cast : undefined;

    return (
        <aside className="space-y-2 rounded-lg border border-hud-accent/15 p-3 text-sm">
            <h3 className="hud-book text-lg text-hud-ink">
                {t('preview.title')}
            </h3>
            <p className="text-hud-ink">{tx(summary.key, summary.values)}</p>
            {percent !== undefined && (
                <p className="text-hud-muted">
                    {t('rollChance', { percent })}
                </p>
            )}
            {layers.payment === 'mana' && (
                <p className="text-hud-muted">{t('balanceNote')}</p>
            )}
            {line && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCasted(true)}
                >
                    <WandSparkles aria-hidden />
                    {t('preview.cast')}
                </Button>
            )}
            {line && casted && (
                <p aria-live="polite" className="text-hud-ink">
                    {tx(line.key, { spell, ...line.values })}
                </p>
            )}
        </aside>
    );
}
