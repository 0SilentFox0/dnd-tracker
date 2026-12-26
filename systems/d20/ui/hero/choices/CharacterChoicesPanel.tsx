'use client';

import { useTranslations } from 'next-intl';

import { LoadingState } from '@/components/common/states';
import { SaveButton } from '@/components/ui/save-button';
import type { AbilityKey } from '@/lib/constants/abilities';
import { useKeptDraft, useSaveStatus } from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import {
    choicesPatch,
    hasChanges,
    useCharacterChoices,
    useChoiceRefs,
} from '@/systems/d20/hooks/hero';
import { rebaseChoices } from '@/systems/d20/rules/choices/rebase';
import { prunePicks } from '@/systems/d20/rules/choices/walk';
import type { ChoicesState } from '@/systems/d20/types/choices';
import { ChoicesEditor } from '@/systems/d20/ui/hero/choices/character/ChoicesEditor';
import type { Character } from '@/types/characters';

interface ChoicesDraft {
    from: ChoicesState;
    data: ChoicesState;
}

interface CharacterChoicesPanelProps {
    campaignId: string;
    characterId: string;
    initial: ChoicesState;
    hero: {
        race: string;
        level: number;
        scores: Record<AbilityKey, number>;
        skills: unknown;
        classMode: boolean;
    };
    onSaved?: (updated: Character) => void;
}

export function CharacterChoicesPanel({
    campaignId,
    characterId,
    initial,
    hero,
    onSaved,
}: CharacterChoicesPanelProps) {
    const t = useTranslations('choices');

    const refs = useChoiceRefs(campaignId, hero.race);

    const [draft, setDraft] = useKeptDraft<ChoicesDraft | null>(
        'choices',
        null,
        (d) => !!d && !jsonEqual(d.from, d.data)
    );

    const data = draft ? rebaseChoices(draft, initial) : initial;

    const choices = useCharacterChoices({ campaignId, characterId, onSaved });

    const saveStatus = useSaveStatus();

    if (!refs.ready)
        return <LoadingState count={3} label={t('editor.loading')} />;

    const edit = (next: ChoicesState) => {
        setDraft(() => ({ from: initial, data: next }));
        choices.clear();
    };

    const submit = () =>
        void saveStatus.track(async () => {
            const patch = choicesPatch(initial, prunePicks(data, refs).state);

            const saved = !hasChanges(patch) || !!(await choices.save(patch));

            // what was picked while the save ran stays, over what was sent
            if (saved)
                setDraft((now) =>
                    now && now !== draft ? { from: data, data: now.data } : null
                );

            return saved;
        });

    return (
        <div className="space-y-4">
            <ChoicesEditor
                state={{ data, set: edit }}
                refs={refs}
                hero={hero}
                check={{ saved: initial, issues: choices.issues }}
            />
            {choices.error && (
                <p role="alert" className="text-sm text-hud-danger">
                    {choices.error}
                </p>
            )}
            <SaveButton
                type="button"
                status={saveStatus.status}
                label={t('editor.save')}
                onClick={submit}
            />
        </div>
    );
}
