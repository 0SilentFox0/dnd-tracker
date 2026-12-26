'use client';

import { ProgressionMobileList } from './parts/ProgressionMobileList';
import { ProgressionTable } from './parts/ProgressionTable';
import type { ProgressionActions } from './ProgressionRowView';

import { HudPanel } from '@/components/hud/page';
import type { ClassProgression } from '@/systems/d20/rules/classes/types';

interface Props {
    progression: ClassProgression;
    actions?: ProgressionActions;
}

export function ClassProgressionMap({ progression, actions }: Props) {
    return (
        <HudPanel as="div">
            <ProgressionTable progression={progression} actions={actions} />
            <ProgressionMobileList
                progression={progression}
                actions={actions}
            />
        </HudPanel>
    );
}
