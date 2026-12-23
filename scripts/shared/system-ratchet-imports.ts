import { importSpecs } from './import-specs';
import {
    escapeRe,
    readSource,
    sourceFiles,
    SYSTEM_ROOTS,
} from './system-ratchet-files';
import { Q } from './system-ratchet-literals';

import { i18nNamespaces } from '@/lib/utils/rules/systems/i18n-namespaces';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export const ownedNamespaces = (): Map<string, string[]> => {
    const owners = new Map<string, string[]>();

    for (const meta of SYSTEM_META as readonly SystemMeta[])
        for (const ns of i18nNamespaces(meta.i18n))
            owners.set(ns, [...(owners.get(ns) ?? []), meta.module]);

    return owners;
};

const nsUseRe = (ns: string) =>
    new RegExp(
        `${Q}${escapeRe(ns)}\\.[^"'\`]+${Q}|ranslations\\(\\s*${Q}${escapeRe(ns)}[.'"\`]`
    );

export const usesNamespace = (text: string, ns: string): boolean =>
    nsUseRe(ns).test(text);

/** `<file>: <ns>` for core code that names a namespace a system owns (`useTranslations('ns')`, `'ns.key'`) */
export const scanOwnedNamespaceUses = (
    files: readonly string[] = sourceFiles()
): string[] => {
    const namespaces = [...ownedNamespaces().keys()];

    return files
        .filter((file) => !file.startsWith('scripts/templates/systems/'))
        .flatMap((file) => {
            const text = readSource(file);

            return namespaces
                .filter((ns) => usesNamespace(text, ns))
                .map((ns) => `${file}: ${ns}`);
        })
        .sort();
};

export const importsSystem = (file: string, text: string): boolean =>
    importSpecs(file, text).some((spec) => spec.startsWith('@/systems/'));

export const isImportAllowed = (file: string): boolean =>
    SYSTEM_ROOTS.includes(file) ||
    file.startsWith('scripts/templates/systems/');

export const scanImporters = (): string[] =>
    sourceFiles().filter(
        (file) =>
            !isImportAllowed(file) &&
            importsSystem(file, readSource(file))
    );
