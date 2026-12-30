'use client';

import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import { Button } from '@/components/ui/button';
// its own domain: the preview pulls the engine into whoever imports it
import {
    PREVIEW_RUNS,
    useMechanicPreview,
} from '@/lib/hooks/mechanics';
import { useText } from '@/lib/i18n/react/use-text';
import { checkOddsOf } from '@/lib/utils/rules/mechanics/check-odds';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';

const percent = (share: number) => Math.round(share * 100);

export function MechanicPreviewPanel({
    mechanic,
    rules,
    scale,
}: {
    mechanic: CustomMechanic;
    rules: Ruleset;
    /** Set by the preview of a scale: the value its slider shows */
    scale?: { id: string; value: number };
}) {
    const t = useTranslations('rules.customMechanics.preview');

    const tOdds = useTranslations('rulesBuilder.checkOdds');

    const text = useText();

    const { result, rollAgain } = useMechanicPreview(mechanic, rules, scale);

    const passive = mechanic.ability.trigger.event === 'passive';

    return (
        <aside className="space-y-2 rounded-lg border border-hud-accent/15 p-3 text-sm">
            <h3 className="hud-book text-lg text-hud-ink">{t('title')}</h3>
            {passive ? (
                <p className="text-hud-muted">{t('passive')}</p>
            ) : (
                result && (
                    <>
                        {result.preview.fired ? (
                            <ul
                                aria-live="polite"
                                className="space-y-0.5 text-hud-ink"
                            >
                                {result.preview.lines.map((line, i) => (
                                    <li key={i}>{text(line)}</li>
                                ))}
                            </ul>
                        ) : (
                            <p aria-live="polite" className="text-hud-muted">
                                {t('silent')}
                            </p>
                        )}
                        <div className="text-hud-muted">
                            <p>
                                {t('fired', {
                                    percent: percent(result.odds.fired),
                                })}
                            </p>
                            {(
                                ['extraTurn', 'skipsTurn', 'strikesBack'] as const
                            ).map(
                                (key) =>
                                    result.odds[key] > 0 && (
                                        <p key={key}>
                                            {t(key, {
                                                percent: percent(
                                                    result.odds[key]
                                                ),
                                            })}
                                        </p>
                                    )
                            )}
                            {checkOddsOf(result.odds).map(({ key, share }) => (
                                <p key={key}>
                                    {tOdds(key, { percent: percent(share) })}
                                </p>
                            ))}
                            <p className="text-xs">
                                {t('runs', { runs: PREVIEW_RUNS })}
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={rollAgain}
                        >
                            <Dices aria-hidden />
                            {t('again')}
                        </Button>
                    </>
                )
            )}
            <p className="border-t border-hud-accent/15 pt-2 text-xs text-hud-muted">
                {t('notInDifficulty')}
            </p>
        </aside>
    );
}
