import { useTranslations } from 'next-intl';

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DND_SKILLS } from '@/lib/constants/skills';
import { toggleItem } from '@/lib/utils/common/collections';
import type { BackgroundFormData } from '@/types/backgrounds';

interface FieldProps {
    data: BackgroundFormData;
    patch: (next: Partial<BackgroundFormData>) => void;
}

export function SkillsField({ data, patch }: FieldProps) {
    const t = useTranslations('backgrounds');

    const tg = useTranslations('gameTerms');

    return (
                    <fieldset className="ds-span space-y-2">
                        <legend>{t('form.skills')}</legend>
                        <div className="flex flex-wrap gap-3">
                            {DND_SKILLS.map((skill) => (
                                <label
                                    key={skill}
                                    className="flex items-center gap-2 text-sm"
                                >
                                    <Checkbox
                                        checked={data.skillProficiencies.includes(
                                            skill
                                        )}
                                        onCheckedChange={() =>
                                            patch({
                                                skillProficiencies:
                                                    toggleItem(
                                                        data.skillProficiencies,
                                                        skill
                                                    ),
                                            })
                                        }
                                    />
                                    {tg(`dndSkills.${skill}`)}
                                </label>
                            ))}
                        </div>
                    </fieldset>
    );
}

export function ToolsField({ data, patch }: FieldProps) {
    const t = useTranslations('backgrounds');

    return (
                    <div className="space-y-2">
                        <Label htmlFor="background-tools">
                            {t('form.tools')}
                        </Label>
                        <Textarea
                            id="background-tools"
                            value={data.toolProficiencies.join(
                                '\n'
                            )}
                            onChange={(e) =>
                                patch({
                                    toolProficiencies:
                                        e.target.value.split('\n'),
                                })
                            }
                            onBlur={() =>
                                patch({
                                    toolProficiencies:
                                        data.toolProficiencies
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                })
                            }
                        />
                    </div>
    );
}
