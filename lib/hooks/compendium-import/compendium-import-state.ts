import type { JsonRecord } from '@/lib/constants/content/compendium-import';
import type {
    CompendiumOptions,
    CompendiumPreview,
    CompendiumReport,
    ImportInput,
} from '@/types/content/compendium-import';

export interface CompendiumFailure {
    error?: unknown;
    key: string;
}

export interface CompendiumImportState {
    root: JsonRecord | null;
    file: { name: string; size: number } | null;
    options: CompendiumOptions;
    preview: CompendiumPreview | null;
    input: ImportInput | null;
    result: CompendiumReport | null;
    rights: boolean;
    reading: boolean;
    failure: CompendiumFailure | null;
    idempotencyKey: string;
}

export type CompendiumImportAction =
    | { type: 'invalidate' }
    | { type: 'options'; options: CompendiumOptions; invalidate?: boolean }
    | { type: 'rights'; rights: boolean }
    | { type: 'failure'; failure: CompendiumFailure | null }
    | { type: 'result'; result: CompendiumReport }
    | { type: 'fileStarted'; file: { name: string; size: number } }
    | { type: 'fileRead'; root: JsonRecord }
    | { type: 'readFailed'; failure: CompendiumFailure }
    | { type: 'readEnded' }
    | { type: 'previewStarted' }
    | {
          type: 'previewed';
          preview: CompendiumPreview;
          input: ImportInput;
          idempotencyKey: string;
      }
    | { type: 'confirmed'; result: CompendiumReport }
    | { type: 'sourceCleared' }
    | { type: 'closed' };

export const initialCompendiumImportState: CompendiumImportState = {
    root: null,
    file: null,
    options: {},
    preview: null,
    input: null,
    result: null,
    rights: false,
    reading: false,
    failure: null,
    idempotencyKey: '',
};

const invalidated = {
    preview: null,
    input: null,
    result: null,
    rights: false,
    idempotencyKey: '',
} as const;

export function compendiumImportReducer(
    state: CompendiumImportState,
    action: CompendiumImportAction
): CompendiumImportState {
    switch (action.type) {
        case 'invalidate':
            return { ...state, ...invalidated };
        case 'options':
            return {
                ...state,
                options: action.options,
                ...(action.invalidate ? invalidated : {}),
            };
        case 'rights':
            return { ...state, rights: action.rights };
        case 'failure':
            return { ...state, failure: action.failure };
        case 'result':
            return { ...state, result: action.result };
        case 'fileStarted':
            return {
                ...state,
                ...invalidated,
                reading: true,
                failure: null,
                file: action.file,
                root: null,
                options: {},
            };
        case 'fileRead':
            return { ...state, root: action.root };
        case 'readFailed':
            return { ...state, file: null, failure: action.failure };
        case 'readEnded':
            return { ...state, reading: false };
        case 'previewStarted':
            return { ...state, ...invalidated, failure: null };
        case 'previewed':
            return {
                ...state,
                preview: action.preview,
                input: action.input,
                idempotencyKey: action.idempotencyKey,
            };
        case 'confirmed':
            return {
                ...state,
                result: action.result,
                preview: null,
                input: null,
                root: null,
                file: null,
                options: {},
            };
        case 'sourceCleared':
            return { ...state, root: null, file: null };
        case 'closed':
            return {
                ...state,
                ...invalidated,
                reading: false,
                failure: null,
                root: null,
                file: null,
                options: {},
            };
    }
}

export const withExcludedKey = (
    options: CompendiumOptions,
    rowKey: string
): CompendiumOptions => ({
    ...options,
    excludedKeys: [...(options.excludedKeys ?? []), rowKey],
});
