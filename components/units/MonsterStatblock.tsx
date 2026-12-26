import { useTranslations } from 'next-intl';

import { useAlignmentLabel } from '@/lib/hooks/characters';
import { useCreatureTypeLabel } from '@/lib/i18n/react/use-creature-type';
import { statblockMovement, statblockSenses } from '@/lib/utils/units/view/statblock-lines';
import type { UnitStatblock } from '@/types/content/units';

export function MonsterStatblock({ block }: { block: UnitStatblock }) {
    const t = useTranslations('gameTerms.monster');

    const creatureTypeLabel = useCreatureTypeLabel();

    const alignmentLabel = useAlignmentLabel();

    const { list: senseList, passivePerception } = statblockSenses(block);

    const senses = senseList.map(({ key, value }) =>
        t('distance', { label: t(`senses.${key}`), value })
    );

    if (passivePerception !== null)
        senses.push(t('passivePerception', { value: passivePerception }));

    const { list: movementList, hover } = statblockMovement(block);

    const movement = movementList.map(({ key, value }) =>
        t('distance', { label: t(key), value })
    );

    if (hover) movement.push(t('hover'));

    return (
        <div className="space-y-1 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-1.5">
                {block.creatureType && (
                    <span className="rounded-sm border px-1.5 py-0.5">
                        {creatureTypeLabel(block.creatureType)}
                    </span>
                )}
                {block.size && <span>{t(`sizes.${block.size}`)}</span>}
                {block.alignment && (
                    <span>{alignmentLabel(block.alignment)}</span>
                )}
            </div>
            {senses.length > 0 && <p>{senses.join(' · ')}</p>}
            {movement.length > 0 && <p>{movement.join(' · ')}</p>}
            {block.languages && (
                <p>{t('languages', { value: block.languages })}</p>
            )}
            {block.telepathy !== undefined && (
                <p>{t('telepathy', { value: block.telepathy })}</p>
            )}
        </div>
    );
}
