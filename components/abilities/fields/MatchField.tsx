'use client';

import type { FieldProps } from './FieldRenderer';

import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    buildMatch,
    MATCH_MODES,
    type MatchMode,
    matchMode,
    matchText,
} from '@/lib/utils/abilities/effect-match-form';
import type { EffectMatch } from '@/lib/utils/abilities/schema';

export function MatchField({
    id,
    value,
    onChange,
}: FieldProps<EffectMatch | undefined>) {
    const te = useTranslator('abilityEditor');

    const mode = matchMode(value);

    return (
        <div className="space-y-1">
            <SelectField
                id={id}
                value={mode}
                options={MATCH_MODES.map((m) => ({
                    value: m,
                    label: te(`matchModes.${m}`),
                }))}
                onValueChange={(v) =>
                    onChange(
                        buildMatch(
                            (v || 'grant') as MatchMode,
                            matchText(value)
                        )
                    )
                }
            />
            {mode !== 'grant' && (
                <Input
                    id={`${id}-text`}
                    value={matchText(value)}
                    onChange={(e) => onChange(buildMatch(mode, e.target.value))}
                />
            )}
        </div>
    );
}
