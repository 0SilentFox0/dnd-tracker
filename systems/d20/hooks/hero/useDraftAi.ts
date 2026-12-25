import type { Dispatch, SetStateAction } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQuery } from '@tanstack/react-query';

import { backgroundStep, type RollKey } from './draft-form-helpers';

import {
    generateBackstory,
    generateDraftAvatar,
    getBackstoryAvailability,
} from '@/lib/api/systems-kit';
import { useOptionalNotify } from '@/lib/hooks/common';
import { characterKeys, type RollStep } from '@/lib/hooks/systems-kit';
import type { DraftInput } from '@/types/characters';

interface Options {
    campaignId: string;
    values: DraftInput;
    setValues: Dispatch<SetStateAction<DraftInput>>;
    start(steps: Array<RollStep<RollKey>>): void;
}

export function useDraftAi({ campaignId, values, setValues, start }: Options) {
    const t = useTranslations('characters.draft');

    const notify = useOptionalNotify();

    const availability = useQuery({
        queryKey: characterKeys.backstoryAvailability(campaignId),
        queryFn: () => getBackstoryAvailability(campaignId),
        staleTime: 5 * 60_000,
    });

    // what the player typed or picked while the answer was on its way is theirs
    const aiMutation = useMutation({
        mutationFn: (_sent: Pick<DraftInput, 'background' | 'goals'>) =>
            generateBackstory(campaignId, {
                name: values.name,
                race: values.race,
                archetype: values.archetype,
                class: values.class,
                background: values.background || undefined,
            }),
        onError: (error) => notify(error.message || t('backstoryFailed')),
        onSuccess: (res, sent) => {
            const keep = {
                background: values.background !== sent.background,
                goals: values.goals !== sent.goals,
            };

            setValues((prev) => ({
                ...prev,
                ...(!keep.background && { background: res.background }),
                ...(!keep.goals && { goals: res.goals }),
            }));

            if (!keep.background) start([backgroundStep(res.background)]);

            if (keep.background || keep.goals) notify(t('aiKeptYours'));
        },
    });

    const avatarMutation = useMutation({
        mutationFn: (_sent: DraftInput['avatar']) =>
            generateDraftAvatar(campaignId, {
                name: values.name,
                race: values.race,
                archetype: values.archetype,
                class: values.class,
            }),
        onError: (error) => notify(error.message || t('avatarFailed')),
        onSuccess: (res, sent) => {
            if (values.avatar !== sent) notify(t('aiKeptYours'));

            setValues((prev) =>
                prev.avatar === sent ? { ...prev, avatar: res.url } : prev
            );
        },
    });

    return {
        available: availability.data?.available === true,
        run: () =>
            aiMutation.mutate({
                background: values.background,
                goals: values.goals,
            }),
        isPending: aiMutation.isPending,
        avatar: {
            available: availability.data?.image === true,
            run: () => avatarMutation.mutate(values.avatar),
            isPending: avatarMutation.isPending,
        },
    };
}
