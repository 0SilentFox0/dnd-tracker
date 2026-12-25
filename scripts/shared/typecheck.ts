/**
 * `tsc --noEmit` in shards, one process each: one process needs ~7.5 GB of heap, a CI runner gives 8.
 * Every shard builds the same program from tsconfig.json and checks its own slice of it, so no file
 * can fall between configs. `--shard=2/3` runs one of them.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import ts from 'typescript';

export const SHARDS = 5;

const HEAP_MB = 6144;

export type Shard = { index: number; count: number };

/** Contiguous slices of about equal weight: neighbours share most of their types. */
export function shardOf<T>(
    items: readonly T[],
    { index, count }: Shard,
    weigh: (item: T) => number
): T[] {
    const total = items.reduce((sum, item) => sum + weigh(item), 0);

    let before = 0;

    return items.filter((item) => {
        const own = total
            ? Math.min(count - 1, Math.floor((before * count) / total))
            : 0;

        before += weigh(item);

        return own === index;
    });
}

export function checkShard(configPath: string, shard: Shard) {
    const broken: ts.Diagnostic[] = [];

    const config = ts.getParsedCommandLineOfConfigFile(
        configPath,
        { noEmit: true, incremental: false },
        {
            ...ts.sys,
            onUnRecoverableConfigFileDiagnostic: (d) => broken.push(d),
        }
    );

    if (!config) return { diagnostics: broken, checked: 0, total: 0 };

    const program = ts.createProgram({
        rootNames: config.fileNames,
        options: config.options,
        projectReferences: config.projectReferences,
    });

    const all = program.getSourceFiles();

    // declaration files cost nothing under skipLibCheck
    const own = shardOf(all, shard, (file) =>
        file.isDeclarationFile ? 0 : file.text.length
    );

    const found = own.flatMap((file) => [
        ...program.getSyntacticDiagnostics(file),
        ...program.getSemanticDiagnostics(file),
    ]);

    const diagnostics = ts.sortAndDeduplicateDiagnostics([
        ...ts.getConfigFileParsingDiagnostics(config),
        ...program.getOptionsDiagnostics(),
        ...program.getGlobalDiagnostics(),
        ...found,
    ]);

    return { diagnostics, checked: own.length, total: all.length };
}

function runOne(shard: Shard): void {
    const { diagnostics, checked, total } = checkShard(
        path.resolve('tsconfig.json'),
        shard
    );

    if (diagnostics.length)
        process.stdout.write(
            ts.formatDiagnostics(diagnostics, {
                getCanonicalFileName: (name) => name,
                getCurrentDirectory: ts.sys.getCurrentDirectory,
                getNewLine: () => ts.sys.newLine,
            })
        );

    console.info(
        `typecheck ${shard.index + 1}/${shard.count}: ${checked} of ${total} files, ${diagnostics.length} errors`
    );

    process.exitCode = diagnostics.length ? 1 : 0;
}

function runAll(): void {
    const script = process.argv[1];

    for (let index = 1; index <= SHARDS; index++) {
        const { status } = spawnSync(
            process.execPath,
            [
                `--max-old-space-size=${HEAP_MB}`,
                '--import',
                'tsx',
                script,
                `--shard=${index}/${SHARDS}`,
            ],
            // the flag above wins over a NODE_OPTIONS of the caller
            { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: '' } }
        );

        if (status !== 0) process.exitCode = 1;
    }
}

function main(): void {
    const arg = process.argv.find((a) => a.startsWith('--shard='));

    if (!arg) return runAll();

    const [index, count] = arg.slice('--shard='.length).split('/').map(Number);

    if (!(index >= 1 && index <= count))
        throw new Error(`bad ${arg}, expected --shard=1/${SHARDS}`);

    // a single shard started by hand or by CI needs the limit too
    if (!process.execArgv.some((a) => a.startsWith('--max-old-space-size'))) {
        const { status } = spawnSync(
            process.execPath,
            [
                `--max-old-space-size=${HEAP_MB}`,
                '--import',
                'tsx',
                process.argv[1],
                arg,
            ],
            { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: '' } }
        );

        process.exitCode = status ?? 1;

        return;
    }

    runOne({ index: index - 1, count });
}

if (process.argv[1]?.endsWith('typecheck.ts')) main();
