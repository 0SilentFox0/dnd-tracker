'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { Radio } from '@/components/ui/radio';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { EntryChoice, PlanEntry } from '@/lib/utils/rules/share/plan';
import type { EntryProblem, EntryWarning } from '@/types/rules-share';

/** `{names}` of a problem or a warning, as the reader knows them */
function useNames() {
    const terms = useTranslator('gameTerms');

    return (note: EntryProblem | EntryWarning): string => {
        if (note.code === 'invalid')
            return note.issues.map((i) => i.path).join(', ');

        if (!('names' in note)) return '';

        return note.code === 'effectOutside'
            ? note.names.map((id) => terms(`module.${id}.name`)).join(', ')
            : note.names.join(', ');
    };
}

export function PlanRow({
    entry,
    sentences,
    needs,
    onChoose,
}: {
    entry: PlanEntry;
    sentences: string[];
    /** Names of the file's entries that come with this one */
    needs: string[];
    onChoose: (choice: EntryChoice) => void;
}) {
    const t = useTranslations('rulesShare');

    const tc = useTranslations('rulesShare.choices');

    const namesOf = useNames();

    const blocked = entry.allowed.length === 1 && entry.allowed[0] === 'skip';

    return (
        <li className="space-y-2 rounded-lg border border-hud-edge p-3 break-words">
            <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="min-w-0 text-hud-ink">{entry.name}</span>
                <span className="text-xs text-hud-muted">
                    {t(`kinds.${entry.kind}`)}
                </span>
                {entry.allowed[0] === 'existing' &&
                    entry.allowed.length === 1 && (
                        <span className="text-xs text-hud-muted">
                            {t('import.exists')}
                        </span>
                    )}
            </div>
            {sentences.map((line, i) => (
                <p key={i} className="text-sm text-hud-muted">
                    {line}
                </p>
            ))}
            {entry.allowed.length > 1 && (
                <div
                    role="radiogroup"
                    aria-label={entry.name}
                    className="flex flex-wrap gap-x-4"
                >
                    {entry.allowed.map((choice) => (
                        <Label variant="plain"
                            key={choice}
                            className="flex min-h-11 items-center gap-2 text-sm"
                        >
                            <Radio
                                name={`choice-${entry.key}`}
                                checked={entry.choice === choice}
                                onChange={() => onChoose(choice)}
                            />
                            {tc(choice)}
                        </Label>
                    ))}
                </div>
            )}
            {needs.length > 0 && !blocked && (
                <p className="text-xs text-hud-muted">
                    {t('import.needs', { names: needs.join(', ') })}
                </p>
            )}
            {entry.problems.map((problem) => (
                <p key={problem.code} className="text-sm text-hud-danger">
                    {t(`problems.${problem.code}`, { names: namesOf(problem) })}
                </p>
            ))}
            {entry.warnings.map((warning) => (
                <p key={warning.code} className="text-sm text-hud-accent">
                    {t(`warnings.${warning.code}`, { names: namesOf(warning) })}
                </p>
            ))}
        </li>
    );
}
