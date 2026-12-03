import { useTranslations } from 'next-intl';

import type { useSkillTreeEditor } from '@/systems/skilltrees/hooks';

export function EditorErrorList({
    errors,
    skillsById,
}: {
    errors: ReturnType<typeof useSkillTreeEditor>['view']['errors'];
    skillsById: Map<string, { name: string }>;
}) {
    const t = useTranslations('skillTree');

    if (errors.length === 0) return null;

    return (
        <ul className="mb-3 text-sm text-hud-danger">
            {errors.map((e) => (
                <li key={`${e.code}:${e.ref}`}>
                    {t(`treeErrors.${e.code}`, {
                        label:
                            e.label ??
                            skillsById.get(e.ref)?.name ??
                            e.ref,
                    })}
                </li>
            ))}
        </ul>
    );
}
