import type { Translator } from '@/lib/i18n/translate/translator';
import { COMPENDIUM_REF_KINDS } from '@/lib/utils/compendium-import/kinds';
import type {
    CompendiumGraphRow,
    CompendiumOptions,
    CompendiumTargets,
} from '@/types/content/compendium-import';

export type CompendiumRef = CompendiumGraphRow['refs'][number];

export const bindingChoices = (
    t: Translator,
    ref: CompendiumRef,
    targets: CompendiumTargets
) => [
    ...targets.local.flatMap((target, i) =>
        target.kind === COMPENDIUM_REF_KINDS[ref.kind]
            ? [
                  {
                      value: `local:0:${i}`,
                      label: t('dependencies.campaignOption', {
                          name: target.name,
                      }),
                  },
              ]
            : []
    ),
    ...targets.templates.flatMap((template, ti) =>
        template.rows.flatMap((target, i) =>
            target.kind === COMPENDIUM_REF_KINDS[ref.kind]
                ? [
                      {
                          value: `template:${ti}:${i}`,
                          label: `${template.name}: ${target.name} (${template.edition})`,
                      },
                  ]
                : []
        )
    ),
];

/** `value` is one of `bindingChoices`: a campaign record or a record of a template */
export function withBinding(
    options: CompendiumOptions,
    ref: CompendiumRef,
    value: string,
    targets: CompendiumTargets
): CompendiumOptions {
    const [location, templateIndex, targetIndex] = value.split(':');

    const template = targets.templates[Number(templateIndex)];

    const target =
        location === 'local'
            ? targets.local[Number(targetIndex)]
            : template.rows[Number(targetIndex)];

    const bindings = { ...options.bindings };

    delete bindings[ref.key];

    const dependencies = (options.dependencies ?? []).filter(
        (choice) => choice.refKey !== ref.key
    );

    if (location === 'local')
        bindings[ref.key] = { kind: target.kind, id: target.id };
    else
        dependencies.push({
            refKey: ref.key,
            templateId: template.id,
            kind: target.kind,
            localId: target.id,
            edition: template.edition,
        });

    return { ...options, bindings, dependencies };
}

export const withOverwrite = (
    options: CompendiumOptions,
    key: string,
    on: boolean
): CompendiumOptions => ({
    ...options,
    overwriteKeys: on
        ? [...(options.overwriteKeys ?? []), key]
        : options.overwriteKeys?.filter((item) => item !== key),
});
