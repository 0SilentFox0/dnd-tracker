'use client';

import type { CSSProperties } from 'react';

import { useText } from '@/lib/i18n/react/use-text';
import { fitLabelSize } from '@/lib/utils/battle/hud/fit-label';
import type { BattleParticipant } from '@/types/battle';
import type { TextRef } from '@/types/text';

interface HpFigureProps {
    participant: BattleParticipant;
    prefix: TextRef | null;
}

function useHpText({ participant, prefix }: HpFigureProps) {
    const text = useText();

    const { currentHp, maxHp } = participant.combatStats;

    return `${prefix ? `${text(prefix)} ` : ''}${currentHp} / ${maxHp}`;
}

export function HpFigure(props: HpFigureProps) {
    return <>{useHpText(props)}</>;
}

/** The figure on one line of a fixed box: a long label makes it smaller */
export function FittedHpFigure({
    fit,
    className,
    ...props
}: HpFigureProps & {
    fit: Parameters<typeof fitLabelSize>[1];
    className?: string;
}) {
    const label = useHpText(props);

    return (
        <span
            className={className}
            style={{ '--fit': `${fitLabelSize(label, fit)}px` } as CSSProperties}
        >
            {label}
        </span>
    );
}
