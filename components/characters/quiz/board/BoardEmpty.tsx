import type { ComponentType } from 'react';

import type { GameIconProps } from '@/components/hud/icons/battle/game/types';

export function BoardEmpty({
    icon: Icon,
    title,
    text,
}: {
    icon: ComponentType<GameIconProps>;
    title: string;
    text: string;
}) {
    return (
        <div className="quiz-board-empty">
            <Icon />
            <p className="hud-sc">{title}</p>
            <p>{text}</p>
        </div>
    );
}
