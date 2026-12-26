'use client';

import { useTranslations } from 'next-intl';

import { Section } from '@/components/battle/participants/Section';
import { useText } from '@/lib/i18n/react/use-text';
import { shownScales } from '@/lib/utils/battle/view';
import { activeThresholds } from '@/lib/utils/rules/scales/conflicts';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export function ScaleDetails({
    participant,
    order,
    rules,
}: {
    participant: BattleParticipant;
    order?: BattleParticipant[];
    rules: Pick<Ruleset, 'scales'>;
}) {
    const t = useTranslations('battle.scales');

    const text = useText();

    // the server has already dropped what this viewer may not see
    const rows = Object.entries(shownScales(participant, order) ?? {}).flatMap(
        ([id, state]) => {
            const scale = rules.scales?.list.find((s) => s.id === id);

            return scale && !scale.enabled ? [] : [{ id, state, scale }];
        }
    );

    if (rows.length === 0) return null;

    return (
        <Section title={t('title')}>
            {rows.map(({ id, state, scale }) => {
                const names = scale
                    ? activeThresholds(scale.thresholds, state.value).map(
                          (x) => x.name
                      )
                    : [];

                return (
                    <div key={id} className="border-b border-white/[.08] py-2">
                        <div className="flex items-center justify-between gap-3">
                            <span className="min-w-0 truncate">
                                {scale ? text(scaleLabel(scale)) : t('deleted')}
                            </span>
                            <span className="shrink-0 font-medium text-[var(--ink)]">
                                {t('value', {
                                    value: state.value,
                                    max: state.max,
                                })}
                            </span>
                        </div>
                        {names.length > 0 && (
                            <p className="text-sm text-[var(--hud-muted)]">
                                {t('thresholds', { names: names.join(', ') })}
                            </p>
                        )}
                    </div>
                );
            })}
        </Section>
    );
}
