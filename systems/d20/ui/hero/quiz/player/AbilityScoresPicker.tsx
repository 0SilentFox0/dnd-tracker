import { AbilityMethodPicker } from '@/components/characters/abilities/AbilityMethodPicker';
import type { AbilityScores } from '@/lib/utils/systems-kit/hero-generate';
import type { usePlayerDraftForm } from '@/systems/d20/hooks/hero';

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
