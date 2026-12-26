import { legacyLines } from './legacy';

import { formatText, joinLines, lineKey } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine, TextRef } from '@/types/text';

export const uniqueLines = (lines: LogLine[]): LogLine[] => [
    ...new Map(lines.map((l) => [lineKey(l), l])).values(),
];

/** The line with its keys and the keys of the refs inside it replaced; stored rows stay as they are */
export function renameLines(
    line: LogLine,
    words?: Readonly<Record<string, string>>
): LogLine {
    if (!words || typeof line === 'string') return line;

    return {
        message: words[line.message] ?? line.message,
        ...(line.params && {
            params: Object.fromEntries(
                Object.entries(line.params).map(([key, value]) => [
                    key,
                    typeof value === 'object'
                        ? (renameLines(value, words) as TextRef)
                        : value,
                ])
            ),
        }),
    };
}

export function renameLog<T extends Pick<BattleAction, 'log'>>(
    action: T,
    words?: Readonly<Record<string, string>>
): T {
    return words && action.log
        ? { ...action, log: action.log.map((l) => renameLines(l, words)) }
        : action;
}

export function actionLines(
    action: Pick<BattleAction, 'log' | 'resultText'>
): LogLine[] {
    return action.log ?? legacyLines(action.resultText);
}

export function formatBattleLog(
    t: Translator,
    action: Pick<BattleAction, 'log' | 'resultText'>,
    separator = ' | '
): string {
    return action.log
        ? action.log.map((line) => formatText(t, line)).join(separator)
        : action.resultText;
}

/** One string while every line is plain text (legacy output unchanged), the line list once refs appear. */
export function lineText(
    lines: readonly LogLine[],
    separator: string
): LogLine | LogLine[] {
    return lines.every((line) => typeof line === 'string')
        ? lines.join(separator)
        : [...lines];
}

/** Plain text stays a legacy `resultText`; refs and line lists become a structured `log` with an empty `resultText`. */
export function logFields(text: LogLine | readonly LogLine[]): {
    resultText: string;
    log?: LogLine[];
} {
    if (typeof text === 'string') return { resultText: text };

    return {
        resultText: '',
        log: Array.isArray(text) ? [...(text as LogLine[])] : [text as LogLine],
    };
}

/** Appends lines to an action, staying a legacy `resultText` while everything is plain text. */
export function withLines<T extends Pick<BattleAction, 'log' | 'resultText'>>(
    action: T,
    extra: readonly LogLine[]
): T {
    if (extra.length === 0) return action;

    if (!action.log && extra.every((line) => typeof line === 'string'))
        return {
            ...action,
            resultText: [action.resultText, ...extra].join(' | '),
        };

    return {
        ...action,
        resultText: '',
        log: [...actionLines(action), ...extra],
    };
}

/** Prepends text to the headline (first line) of an action. */
export function withPrefix<T extends Pick<BattleAction, 'log' | 'resultText'>>(
    action: T,
    prefix: LogLine
): T {
    if (!action.log && typeof prefix === 'string')
        return { ...action, resultText: `${prefix}${action.resultText}` };

    const [first = '', ...rest] = actionLines(action);

    return {
        ...action,
        resultText: '',
        log: [joinLines([prefix, first]), ...rest],
    };
}
