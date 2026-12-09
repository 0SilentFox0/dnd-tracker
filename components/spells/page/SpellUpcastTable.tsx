'use client';

import { useTranslations } from 'next-intl';

import type { SpellFlowModel } from '@/lib/utils/spells/flow-model';

export function SpellUpcastTable({
    upcast,
}: {
    upcast: NonNullable<SpellFlowModel['upcast']>;
}) {
    const t = useTranslations('spells.view.upcast');

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <tbody>
                    <tr>
                        <th scope="row" className="py-1 pr-3 text-left font-normal text-hud-muted">
                            {t('slot')}
                        </th>
                        {upcast.levels.map((level) => (
                            <td key={level} className="px-2 py-1 text-hud-ink">
                                {level}
                            </td>
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className="py-1 pr-3 text-left font-normal text-hud-muted">
                            {t('dice')}
                        </th>
                        {upcast.dice.map((dice, i) => (
                            <td key={i} className="px-2 py-1 whitespace-nowrap text-hud-accent-fg">
                                {dice}
                            </td>
                        ))}
                    </tr>
                </tbody>
            </table>
        </div>
    );
}
