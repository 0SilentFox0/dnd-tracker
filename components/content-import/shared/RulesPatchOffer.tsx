'use client';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { CompendiumImportController } from '@/lib/hooks/compendium-import';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { describeRulesPatch } from '@/lib/utils/compendium-import/labels';

export function RulesPatchOffer({
    wizard,
}: {
    wizard: CompendiumImportController;
}) {
    const t = useTranslator('compendium');

    const { preview, options, busy } = wizard.state;

    const patch = preview?.report.recommendedRulesPatch;

    if (!patch) return null;

    return (
        <div className="space-y-1 rounded-lg border border-hud-accent p-3 text-sm">
            {'classes' in patch && <p>{t('rulesOffer.text')}</p>}
            {'conditions' in patch && <p>{t('rulesOffer.conditions')}</p>}
            <Label variant="plain" className="flex items-start gap-2">
                <Checkbox
                    className="mt-0.5 h-4 w-4 shrink-0 accent-hud-accent"
                    checked={!!options.rulesPatch}
                    disabled={busy}
                    onCheckedChange={(v) =>
                        wizard.actions.applyOptions({
                            ...options,
                            rulesPatch: v === true ? patch : undefined,
                        })
                    }
                />{' '}
                {t('rulesOffer.apply', {
                    summary: describeRulesPatch(t, patch),
                })}
            </Label>
        </div>
    );
}
