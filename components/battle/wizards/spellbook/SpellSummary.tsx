import { useTranslations } from 'next-intl';

import { PendingChoiceNote } from '@/components/battle/wizards/PendingChoiceNote';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import type { SpellFlowState } from '@/lib/utils/battle/flows';
import { targetingLabel } from '@/lib/utils/spells/model/labels';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';
import type { LogLine } from '@/types/text';

interface SpellSummaryProps {
    spell: BookSpell;
    state: SpellFlowState;
    targets: BattleParticipant[];
    formula: string;
    targeting: Parameters<typeof targetingLabel>[0];
    slotCost: LogLine | null;
    /** The cost is paid with health */
    health?: boolean;
}

export function SpellSummary({
    spell,
    state,
    targets,
    formula,
    targeting,
    slotCost,
    health,
}: SpellSummaryProps) {
    const tw = useTranslations('battleWizards.spell.summary');

    const text = useText();

    const names = state.targetIds.flatMap(
        (id) =>
            targets.find((p) => p.basicInfo.id === id)?.basicInfo.name ?? []
    );

    return (
        <>
            <div className="hud-sc text-xl font-bold">{spell.name}</div>
            <div className="mt-2 text-base">
                {names.length > 0 && (
                    <p>{tw('targets', { targets: names.join(', ') })}</p>
                )}
                {state.pick?.targetMode === 'none' && (
                    <p>
                        {tw('targets', {
                            targets: text(targetingLabel(targeting)),
                        })}
                    </p>
                )}
                {state.damage.length > 0 && (
                    <p>
                        {tw('dice', {
                            dice: state.damage.join(' + '),
                            sum: state.damage.reduce<number>(
                                (a, b) => a + (b ?? 0),
                                0
                            ),
                            formula,
                        })}
                    </p>
                )}
                <p className="mt-2 text-sm text-[var(--hud-muted)] italic">
                    {tw('note')}
                </p>
                {slotCost && (
                    <p
                        className={cn(
                            'text-sm italic',
                            health
                                ? 'text-hud-danger'
                                : 'text-[var(--hud-muted)]'
                        )}
                    >
                        {text(slotCost)}
                    </p>
                )}
            </div>
            {state.waitingCrit && <PendingChoiceNote />}
            {state.error && (
                <p className="mt-2 text-sm text-[#e9a08f]">
                    {text(state.error)}
                </p>
            )}
        </>
    );
}
