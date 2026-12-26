'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { CombatRow } from './CombatRow';

import { HudSection } from '@/components/hud/form';
import { HudSheetHeading } from '@/components/hud/page';
import { useText } from '@/lib/i18n/react/use-text';
import { activeThresholds } from '@/lib/utils/rules/scales/conflicts';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Scale } from '@/lib/utils/rules/scales/schema';

export function ScaleRows({ scales: all }: { scales: readonly Scale[] }) {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.scales');

    const text = useText();

    const scales = all.filter(
        (s) => s.enabled && s.appliesTo !== 'units'
    );

    const rows = scales.flatMap((scale) => {
        const state = sheet.scales?.[scale.id];

        // the server leaves out a number this viewer may not know
        const hidden = !state && scale.visibleTo === 'dm' && !sheet.viewer.isDM;

        return state || hidden ? [{ scale, state }] : [];
    });

    if (rows.length === 0) return null;

    return (
        <HudSection
            panel
            header={<HudSheetHeading>{t('title')}</HudSheetHeading>}
            className="motion-rise [--i:2]"
        >
            {rows.map(({ scale, state }) => {
                const names = state
                    ? activeThresholds(scale.thresholds, state.value).map(
                          (x) => x.name
                      )
                    : [];

                const notes = [
                    state && scale.keep === 'battle'
                        ? t('start', { value: state.value })
                        : '',
                    names.length
                        ? t('thresholds', { names: names.join(', ') })
                        : '',
                ].filter(Boolean);

                return (
                    <CombatRow
                        key={scale.id}
                        label={text(scaleLabel(scale))}
                        hint={scale.description}
                        note={notes.join(' · ') || undefined}
                        value={
                            state
                                ? t('value', {
                                      value: state.value,
                                      max: state.max,
                                  })
                                : t('hidden')
                        }
                    />
                );
            })}
        </HudSection>
    );
}
