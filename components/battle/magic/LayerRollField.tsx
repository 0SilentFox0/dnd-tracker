import { useTranslations } from 'next-intl';

import { DieInput } from '@/components/battle/hud/DiceInput';
import { Label } from '@/components/ui/label';
import type { useSpellBook } from '@/lib/hooks/battle';
import { LAYER_ROLL_SIDES } from '@/lib/utils/rules/magic-layers/defaults';

/** The campaign's d20 roll for a spell; an empty field leaves it to the server */
export function LayerRollField({
    book,
}: {
    book: ReturnType<typeof useSpellBook>;
}) {
    const t = useTranslations('battleWizards.spell.pay');

    const { state, view, actions } = book;

    if (!view.rollHint) return null;

    const { target, bonus, hidden } = view.rollHint;

    const label = t('rollNeeded', { target });

    return (
        <div className="mt-3 text-sm">
            <Label
                variant="plain"
                className="flex items-center justify-between gap-3"
            >
                <span className="min-w-0">
                    <span className="hud-sc font-bold">{label}</span>
                    {bonus !== undefined && (
                        <span className="block text-xs text-hud-muted">
                            d{LAYER_ROLL_SIDES} {bonus < 0 ? '−' : '+'} {Math.abs(bonus)}
                        </span>
                    )}
                    {hidden && (
                        <span className="block text-xs text-hud-muted">
                            {t('rollBonusHidden')}
                        </span>
                    )}
                </span>
                <DieInput
                    label={label}
                    sides={LAYER_ROLL_SIDES}
                    value={state.castRoll}
                    onChange={actions.setCastRoll}
                    className="h-12 w-20 border border-white/20 bg-black/30 text-center text-lg"
                />
            </Label>
            {state.castServer && (
                <p role="status" className="mt-1 text-xs text-hud-muted">
                    {t('rollAuto')}
                </p>
            )}
        </div>
    );
}
