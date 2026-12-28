import { useState } from 'react';

import {
    outOfSlots,
    type SlotGateView,
} from '@/lib/hooks/battle/spells/spell-slot-gate';
import type { BookSpell } from '@/types/content/spells';

type BookView = SlotGateView & {
    costUsed(s: BookSpell): boolean;
    verbalBlocked(s: BookSpell): boolean;
    unpicked(s: BookSpell): boolean;
};

/** Mirrors the enabled state of the book's «choose targets» button. */
function castsWithoutChoice(s: BookSpell, view: BookView): boolean {
    return (
        s.executionMode !== 'manual' &&
        s.cost !== 'long' &&
        !view.costUsed(s) &&
        !view.verbalBlocked(s) &&
        !view.unpicked(s) &&
        !outOfSlots(view, s)
    );
}

interface AutoPickInput {
    flowStep: string;
    spells: BookSpell[];
    selected: BookSpell | null;
    view: BookView;
    actions: {
        open(level: number): void;
        pick(s: BookSpell): void;
        toTargets(): void;
    };
}

export function useSpellAutoPick({
    flowStep,
    spells,
    selected,
    view,
    actions,
}: AutoPickInput) {
    const [autoPick, setAutoPick] = useState<{
        id: string;
        stage: 'pick' | 'advance';
    } | null>(null);

    // a recommended spell skips the book: pick it, then go straight to targeting when it can be cast as is
    if (autoPick?.stage === 'pick' && flowStep !== 'closed') {
        const target = spells.find((s) => s.id === autoPick.id);

        if (flowStep === 'book' && target) {
            actions.pick(target);
            setAutoPick({ id: target.id, stage: 'advance' });
        } else if (flowStep !== 'book' || spells.length > 0) {
            setAutoPick(null);
        }
    }

    if (autoPick?.stage === 'advance' && flowStep !== 'book') {
        setAutoPick(null);

        if (
            flowStep === 'spell' &&
            selected?.id === autoPick.id &&
            castsWithoutChoice(selected, view)
        )
            actions.toTargets();
    }

    return {
        active: !!autoPick,
        openSpell: (level: number, spellId?: string) => {
            actions.open(level);
            setAutoPick(spellId ? { id: spellId, stage: 'pick' } : null);
        },
    };
}
