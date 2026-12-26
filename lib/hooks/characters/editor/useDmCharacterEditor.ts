'use client';

import { useTranslations } from 'next-intl';

import {
    type CharacterEditorOptions,
    useCharacterEditor,
} from './useCharacterEditor';

import { useArtifactsList } from '@/lib/hooks/artifacts';
import {
    useDeleteCharacter,
    useLevelUpCharacter,
} from '@/lib/hooks/characters/useCharacters';
import { useConfirm, useNotify } from '@/lib/hooks/common';

export function useDmCharacterEditor(options: CharacterEditorOptions) {
    const { campaignId, characterId } = options;

    const t = useTranslations('characters.editor');

    const tc = useTranslations('common.actions');

    const confirm = useConfirm();

    const notify = useNotify();

    const editor = useCharacterEditor(options);

    const loaded = !!editor.query.data;

    const { data: artifacts = [] } = useArtifactsList(campaignId, {
        enabled: loaded,
    });

    const levelUpMutation = useLevelUpCharacter(campaignId);

    const deleteMutation = useDeleteCharacter(campaignId);

    const remove = () =>
        confirm({
            title: t('deleteTitle', { name: editor.form.basicInfo.data.name }),
            description: t('deleteDescription'),
            confirmLabel: tc('delete'),
            onConfirm: () => deleteMutation.mutateAsync(characterId),
        });

    const levelUp = async () => {
        const { name, level } = editor.form.basicInfo.data;

        let details: { abilityIncreased?: string | null } | undefined;

        const ok = await confirm({
            title: t('levelUpTitle', { name, from: level, to: level + 1 }),
            confirmLabel: t('levelUpConfirm'),
            onConfirm: async () => {
                const updated = await levelUpMutation.mutateAsync(characterId);

                editor.mergeLevelUp(updated);
                details = updated.levelUpDetails as typeof details;
            },
        });

        if (ok && details) {
            void notify(
                details.abilityIncreased
                    ? t('levelUpDoneIncreased', {
                          ability: details.abilityIncreased,
                      })
                    : t('levelUpDoneMaxed')
            );
        }
    };

    return {
        ...editor,
        artifacts,
        dmActions: { levelUp, applyClassLevelUp: editor.mergeLevelUp, remove },
    };
}

export type DmCharacterEditor = ReturnType<typeof useDmCharacterEditor>;
