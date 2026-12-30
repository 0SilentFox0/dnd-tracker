import { useFirstOption } from '@/lib/hooks/systems-kit';
import type {
    PlayerDraftFormOptions,
    usePlayerDraftForm,
} from '@/systems/d20/hooks/hero/draft/usePlayerDraftForm';

/** A hero made by hand starts with the first race and class */
export function usePreselect(
    { characterId, initial }: PlayerDraftFormOptions,
    {
        form,
        race,
    }: {
        form: ReturnType<typeof usePlayerDraftForm>['form'];
        race: string | undefined;
    }
) {
    // a saved draft keeps its own answers, a generated hero brings them
    const preselect = !characterId && initial !== 'generate';

    useFirstOption(
        form.values.race,
        preselect ? race : undefined,
        (name) => form.set('race', name)
    );

    useFirstOption(
        form.values.classId,
        preselect ? form.classes?.list[0]?.id : undefined,
        (id) => form.classes?.set(id)
    );
}
