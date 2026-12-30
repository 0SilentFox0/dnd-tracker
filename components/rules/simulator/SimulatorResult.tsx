'use client';

import { HeroRows } from './HeroRows';
import { useSimNumbers } from './useSimNumbers';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SimPack, SimReport } from '@/lib/utils/battle/simulation/types';

export function SimulatorResult({
    report,
    heroes,
}: {
    report: SimReport;
    heroes: SimPack['heroes'];
}) {
    const t = useTranslator('rulesSimulator');

    const { amount, share } = useSimNumbers();

    const { stored, draft, verdict, stopped } = report;

    const sides = draft ? [stored, draft] : [stored];

    const rows = [
        { key: 'winRate', of: (s: typeof stored) => share(s.winRate) },
        { key: 'rounds', of: (s: typeof stored) => amount(s.rounds) },
        { key: 'standing', of: (s: typeof stored) => amount(s.standing) },
        ...(sides.some((s) => s.unfinished > 0)
            ? [
                  {
                      key: 'unfinished',
                      of: (s: typeof stored) => amount(s.unfinished),
                  },
              ]
            : []),
    ] as const;

    return (
        <div className="space-y-3">
            <table className="w-full text-sm tabular-nums">
                <thead className="text-hud-muted">
                    <tr>
                        <td />
                        <th scope="col" className="py-1 text-right font-normal">
                            {t('result.stored')}
                        </th>
                        {draft && (
                            <th
                                scope="col"
                                className="py-1 text-right font-normal"
                            >
                                {t('result.draft')}
                            </th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ key, of }) => (
                        <tr key={key} className="border-t border-hud-rule">
                            <th
                                scope="row"
                                className="py-1.5 text-left font-normal"
                            >
                                {t(`result.${key}`)}
                            </th>
                            {sides.map((side, i) => (
                                <td key={i} className="text-right text-hud-ink">
                                    {of(side)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="text-hud-ink">
                {verdict
                    ? t(`result.${verdict}`, { count: stored.battles })
                    : t('result.noChanges')}
            </p>
            {stopped && (
                <p className="text-sm text-hud-muted">
                    {t(stopped === 'time' ? 'timedOut' : 'stopped', {
                        count: stored.battles,
                    })}
                </p>
            )}
            <HeroRows stored={stored} draft={draft} heroes={heroes} />
        </div>
    );
}
