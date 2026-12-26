import type { usePlayerDraftForm } from '@/systems/d20/hooks/hero';
import type { AbilityScores } from '@/systems/d20/rules/hero/ability-methods';
import { AbilityMethodPicker } from '@/systems/d20/ui/stats/abilities/AbilityMethodPicker';

type DraftForm = ReturnType<typeof usePlayerDraftForm>;

interface AbilityScoresPickerProps {
    form: DraftForm['form'];
    scoreStatus: DraftForm['scoreStatus'];
    reveal: DraftForm['reveal'];
}

export function AbilityScoresPicker({
    form,
    scoreStatus,
    reveal,
}: AbilityScoresPickerProps) {
    return (
        <AbilityMethodPicker
            scores={form.values as AbilityScores}
            model={{
                method: form.method,
                setMethod: form.setMethod,
                setScore: form.setScore,
                rolls: form.rolls ?? null,
                roll: form.roll,
                rollLocked: form.rollLocked,
                status: scoreStatus,
            }}
            reveal={reveal}
        />
    );
}
