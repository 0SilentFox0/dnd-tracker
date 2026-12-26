'use client';

import { useTranslations } from 'next-intl';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { FieldRenderer } from '@/components/abilities/fields/FieldRenderer';
import { useScaleDefaults } from '@/components/abilities/fields/scale-options';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { getAtPath, setAtPath } from '@/lib/utils/abilities/editor-paths';
import {
    FLAG_DEFAULTS,
    FLAG_FIELDS,
} from '@/lib/utils/abilities/registry/effects/flags/flags';
import {
    DURATION_FIELD,
    type LocalizedFieldMeta,
    TARGET_FIELD,
} from '@/lib/utils/abilities/registry/fields';
import type { Effect, FlagEffect, FlagKey } from '@/lib/utils/abilities/schema';

export function FlagEditor({
    effect,
    path,
    onChange,
}: {
    effect: FlagEffect;
    path: string;
    onChange: (e: Effect) => void;
}) {
    const t = useTranslations('abilities.fields');

    const tr = useTranslator('abilityEditor');

    const { flags, offersField } = useAbilityComposition(
        useAbilityEditor().campaignId
    );

    const withScale = useScaleDefaults();

    const flagOptions = (
        flags.includes(effect.flag) ? flags : [effect.flag, ...flags]
    ).map((value) => ({ value, label: tr(`flags.${value}.label`) }));

    const flagMeta: LocalizedFieldMeta = {
        name: 'flag',
        label: t('flag'),
        input: 'select',
        options: flagOptions,
    };

    const changeFlag = (flag: unknown) => {
        if (typeof flag !== 'string' || flag === effect.flag) return;

        const next = flag as FlagKey;

        onChange({
            kind: 'flag',
            flag: next,
            ...withScale(FLAG_DEFAULTS[next]),
            ...(effect.target && { target: effect.target }),
            ...(effect.duration && { duration: effect.duration }),
        } as Effect);
    };

    const fields = [
        ...(FLAG_FIELDS[effect.flag] ?? []).filter((f) =>
            offersField(f, effect)
        ),
        TARGET_FIELD,
        DURATION_FIELD,
    ];

    return (
        <>
            <FieldRenderer
                meta={flagMeta}
                path={`${path}.flag`}
                value={effect.flag}
                onChange={changeFlag}
            />
            {fields.map((f) => (
                <FieldRenderer
                    key={f.name}
                    meta={f}
                    owner={`flags.${effect.flag}`}
                    path={`${path}.${f.name}`}
                    value={getAtPath(effect, f.name)}
                    onChange={(v) => onChange(setAtPath(effect, f.name, v))}
                />
            ))}
        </>
    );
}
