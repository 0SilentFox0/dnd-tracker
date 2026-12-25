import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EXCEPTIONS = path.join(__dirname, 'audit-exceptions.json');

const BLOCKING = new Set(['high', 'critical']);

type Advisory = {
    github_advisory_id: string;
    module_name: string;
    severity: string;
    title: string;
    patched_versions: string;
};

export type AuditException = { id: string; reason: string; until: string };

export type AuditVerdict = { problems: string[]; notes: string[] };

/** Throws when the registry gave no report: an audit that did not run must not pass. */
export function advisoriesOf(output: string): Advisory[] {
    const report = JSON.parse(output) as {
        advisories?: Record<string, Advisory>;
        error?: { message?: string };
    };

    if (!report.advisories)
        throw new Error(
            `pnpm audit gave no report: ${report.error?.message ?? output.slice(0, 300)}`
        );

    return Object.values(report.advisories);
}

export function auditVerdict(
    advisories: readonly Advisory[],
    exceptions: readonly AuditException[],
    today: string
): AuditVerdict {
    const problems: string[] = [];

    const notes: string[] = [];

    const byId = new Map(exceptions.map((e) => [e.id, e]));

    for (const { id, reason, until } of exceptions) {
        if (!reason?.trim())
            problems.push(`${id}: the exception has no reason`);

        if (!/^\d{4}-\d{2}-\d{2}$/.test(until ?? ''))
            problems.push(`${id}: "until" must be a date like 2027-01-31`);

        if (!advisories.some((a) => a.github_advisory_id === id))
            notes.push(`${id}: not reported any more, remove the exception`);
    }

    for (const a of advisories) {
        if (!BLOCKING.has(a.severity)) continue;

        const line = `${a.github_advisory_id} ${a.severity} ${a.module_name}: ${a.title} (fixed in ${a.patched_versions})`;

        const exception = byId.get(a.github_advisory_id);

        if (!exception) problems.push(line);
        else if (exception.until < today)
            problems.push(`${line}, the exception ended ${exception.until}`);
        else notes.push(`${line}, allowed until ${exception.until}`);
    }

    return { problems, notes };
}

if (require.main === module) {
    // a non-zero exit only says that something was found
    const { stdout, stderr } = spawnSync(
        'pnpm',
        ['audit', '--prod', '--json'],
        {
            encoding: 'utf8',
            maxBuffer: 64 * 1024 * 1024,
        }
    );

    if (!stdout) throw new Error(`pnpm audit did not answer: ${stderr}`);

    const { problems, notes } = auditVerdict(
        advisoriesOf(stdout),
        JSON.parse(fs.readFileSync(EXCEPTIONS, 'utf8')) as AuditException[],
        new Date().toISOString().slice(0, 10)
    );

    for (const note of notes) console.log(`note: ${note}`);

    for (const problem of problems) console.error(problem);

    if (problems.length) {
        console.error(
            `${problems.length} to fix: raise the package or add { id, reason, until } to scripts/shared/audit-exceptions.json`
        );
        process.exit(1);
    }

    console.log('no high or critical advisory in production dependencies');
}
