'use client';

import { SelectField } from '@/components/ui/select-field';
import type { CompendiumImportController } from '@/lib/hooks/compendium-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    bindingChoices,
    type CompendiumRef,
    withBinding,
} from '@/lib/utils/compendium-import/bindings';
import { editionLabel, kindLabel } from '@/lib/utils/compendium-import/labels';

export function DependencyRef({
    dependency,
    wizard,
}: {
    dependency: CompendiumRef;
    wizard: CompendiumImportController;
}) {
    const t = useTranslator('compendium');

    const { options, targets, busy } = wizard.state;

    return (
        <div>
            <p className="text-hud-muted">
                {t('dependencies.dependency', {
                    kind: kindLabel(t, dependency.kind),
                    name: dependency.name,
                })}
                {[dependency.source, editionLabel(t, dependency.edition)]
                    .filter(Boolean)
                    .map((part) => ` · ${part}`)
                    .join('')}
                {!dependency.unresolved && ` — ${t('dependencies.matched')}`}
            </p>
            <SelectField
                aria-label={t('dependencies.bindingLabel', {
                    name: dependency.name,
                })}
                value=""
                disabled={busy}
                className="max-w-full"
                placeholder={t(
                    dependency.unresolved
                        ? 'dependencies.unresolvedPlaceholder'
                        : 'dependencies.changePlaceholder'
                )}
                options={bindingChoices(t, dependency, targets)}
                onValueChange={(value) => {
                    if (value)
                        wizard.actions.applyOptions(
                            withBinding(options, dependency, value, targets)
                        );
                }}
            />
        </div>
    );
}
