import { useTranslations } from 'next-intl';

import type { PercentileAttackDetails } from '@/systems/wfrp/rules/percentile/details';

/** `defender` is absent when the viewer may not see the target's defense, so only the net result shows. */
export function PercentileResultLines({
    p,
    hit,
}: {
    p: PercentileAttackDetails;
    hit: boolean;
}) {
    const t = useTranslations('battleWizards.attack.summary.d100');

    const tf = useTranslations('battleWfrp.ui.fortune');

    return (
        <div className="mt-1 space-y-0.5 text-sm text-hud-soft">
            <div>{t('roll', { roll: p.roll, target: p.target })}</div>
            <div>
                {p.defender
                    ? t('sl', { sl: p.sl, defSl: p.defender.sl, net: p.netSl })
                    : t('net', { net: p.netSl })}
            </div>
            {hit && (
                <div>
                    {t('location', { location: t(`locations.${p.location}`) })}
                </div>
            )}
            {p.fortune && (
                <div className="text-hud-accent-fg">
                    {p.fortune.kind === 'sl'
                        ? tf('usedSl')
                        : p.fortune.kind === 'notFail'
                          ? tf('usedNotFail')
                          : p.fortune.kind === 'advantage'
                            ? tf('usedAdvantage')
                            : p.fortune.rolls
                              ? tf('usedRerolls', {
                                    rolls: p.fortune.rolls.length,
                                })
                              : p.fortune.firstRoll !== undefined
                                ? tf('used', { first: p.fortune.firstRoll })
                                : `${tf('label')}: ${tf('reroll')}`}
                </div>
            )}
            {p.momentumUsed && (
                <div className="text-hud-accent-fg">{t('momentum.spent')}</div>
            )}
            {p.momentumAdvantage && (
                <div className="text-hud-accent-fg">
                    {t('momentum.advantage')}
                </div>
            )}
            {hit && (p.opposed ?? !!p.defender) && (
                <div className="text-hud-accent-fg">{t('momentum.gained')}</div>
            )}
        </div>
    );
}
