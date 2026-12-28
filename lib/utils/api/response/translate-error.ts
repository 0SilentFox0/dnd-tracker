import { NextResponse } from 'next/server';

import type { ApiErrorBody } from './api-response';
import { capIssues } from './cap-issues';

import 'server-only';
import {
    API_ERROR_PARAMS,
    type ApiErrorKey,
    type ErrorParams,
} from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import {
    getTranslator,
    type Translator,
} from '@/lib/i18n/translate/translator';
import { systemNamespaces } from '@/lib/utils/rules/systems/meta';

export type ApiErrorSource = {
    error: string;
    issues?: unknown;
    params?: ErrorParams;
};

export type ApiErrorInput = ApiErrorSource & Record<string, unknown>;

export type TranslatedIssue = Record<string, unknown> & {
    message: string;
    pathLabel?: string;
};

const isIssue = (
    value: unknown
): value is Record<string, unknown> & { message: string } =>
    !!value &&
    typeof value === 'object' &&
    typeof (value as { message?: unknown }).message === 'string';

function pathLabel(t: Translator, path: unknown): string | undefined {
    if (!Array.isArray(path) || !path.length) return undefined;

    return path
        .map((segment) => {
            if (typeof segment === 'number') return `#${segment + 1}`;

            const key = [
                `errors.fields.${String(segment)}`,
                // a module labels the fields of its own content
                ...systemNamespaces().map(
                    (ns) => `${ns}.errorFields.${String(segment)}`
                ),
            ].find((k) => t.has(k));

            return key ? t(key) : String(segment);
        })
        .join(' › ');
}

function translateIssues(t: Translator, issues: unknown): unknown {
    if (!Array.isArray(issues)) return issues;

    return issues.map((issue) => {
        if (!isIssue(issue)) return issue;

        const label = pathLabel(t, issue.path);

        const { params: _params, ...rest } = issue;

        const translated: TranslatedIssue = {
            ...rest,
            message: translateIssue(
                t,
                issue as Parameters<typeof translateIssue>[1]
            ),
        };

        if (label) translated.pathLabel = label;

        return translated;
    });
}

// a param that is itself a key (e.g. the detail of a composed message) is translated before formatting
function translateParams(
    t: Translator,
    params: ErrorParams | undefined
): ErrorParams | undefined {
    if (!params) return params;

    const translate = (name: string, value: ErrorParams[string]) => {
        // a nested ref, such as the name of an act inside a refusal
        if (typeof value === 'object') return translateIssue(t, value);

        if (typeof value !== 'string' || !t.has(value)) return value;

        const { [name]: _self, ...rest } = params;

        return Object.keys(rest).length ? t(value, rest) : t(value);
    };

    return Object.fromEntries(
        Object.entries(params).map(([name, value]) => [
            name,
            translate(name, value),
        ])
    );
}

export function translateErrorBody(
    t: Translator,
    body: ApiErrorSource
): ApiErrorBody {
    const issues =
        body.issues === undefined
            ? {}
            : { issues: translateIssues(t, body.issues) };

    if (!t.has(body.error)) return { error: body.error, ...issues };

    const params = {
        ...API_ERROR_PARAMS[body.error as ApiErrorKey],
        ...translateParams(t, body.params),
    };

    return { error: t(body.error, params), errorKey: body.error, ...issues };
}

export const localeOrRequest = async (
    explicit?: Locale | null
): Promise<Locale> =>
    explicit ?? (await getRequestLocale().catch(() => DEFAULT_LOCALE));

export async function requestTranslator(): Promise<Translator> {
    return getTranslator(await localeOrRequest());
}

async function translateInRequest(body: ApiErrorSource): Promise<ApiErrorBody> {
    try {
        return translateErrorBody(await requestTranslator(), body);
    } catch {
        return {
            error: body.error,
            ...(body.issues !== undefined && { issues: body.issues }),
        };
    }
}

export const API_ERROR_SOURCE = Symbol('apiErrorSource');

export const apiErrorSourceOf = (
    response: Response
): ApiErrorSource | undefined =>
    (response as Response & { [API_ERROR_SOURCE]?: ApiErrorSource })[
        API_ERROR_SOURCE
    ];

export function apiErrorJson(
    { error, issues: allIssues, params, ...rest }: ApiErrorInput,
    init: ResponseInit = {}
): NextResponse {
    const issues = capIssues(allIssues);

    const headers = new Headers(init.headers);

    headers.set('Content-Type', 'application/json');

    const stream = new ReadableStream<Uint8Array>({
        // start runs synchronously inside the constructor, so the request's async context (cookies/headers) is still active
        async start(controller) {
            const body = await translateInRequest({ error, issues, params });

            controller.enqueue(
                new TextEncoder().encode(JSON.stringify({ ...rest, ...body }))
            );
            controller.close();
        },
    });

    const response = new NextResponse(stream, { ...init, headers });

    // in-process callers (operation-runner) rethrow the untranslated key with its params instead of re-parsing the translated body
    Object.defineProperty(response, API_ERROR_SOURCE, {
        value: { error, issues, params } satisfies ApiErrorSource,
    });

    return response;
}
