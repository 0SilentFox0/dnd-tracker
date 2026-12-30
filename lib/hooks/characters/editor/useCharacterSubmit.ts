import { type FormEvent, useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { basicInfoIssue } from '@/lib/utils/characters/form/basic-info-issue';
import type { CharacterFormData } from '@/types/characters';

interface CharacterSubmitOptions {
    requireRace?: boolean;
    requireClass?: boolean;
    onSubmit: (data: CharacterFormData) => Promise<CharacterFormData | void>;
    setFormData(data: CharacterFormData): void;
}

export function useCharacterSubmit(
    formData: CharacterFormData,
    options: CharacterSubmitOptions
) {
    const t = useTranslations('characters.form.validation');

    const [isLoading, setIsLoading] = useState(false);

    const [error, setError] = useState<string | null>(null);

    const { requireRace = true, requireClass = true } = options;

    const handleSubmit = useCallback(
        /** `late` was settled in the same event, the state holds it only after the next render */
        async (
            e: FormEvent,
            late?: Partial<CharacterFormData['basicInfo']>
        ) => {
            e.preventDefault();
            setError(null);

            const data = late
                ? {
                      ...formData,
                      basicInfo: { ...formData.basicInfo, ...late },
                  }
                : formData;

            const issue = basicInfoIssue(data.basicInfo, {
                race: requireRace,
                class: requireClass,
            });

            if (issue) {
                setError(t(issue));

                return;
            }

            setIsLoading(true);
            try {
                const next = await options.onSubmit(data);

                if (next) options.setFormData(next);
            } catch (err) {
                setError((err as Error).message);
            } finally {
                setIsLoading(false);
            }
        },
        [formData, options, requireRace, requireClass, t]
    );

    return { status: { isLoading, error }, handleSubmit };
}
