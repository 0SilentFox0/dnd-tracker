// node scripts/shared/push-email-templates.mjs --ref <supabase project ref> [--yes]: shows which auth email templates differ, --yes writes them. Needs SUPABASE_ACCESS_TOKEN.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
    options: { ref: { type: 'string' }, yes: { type: 'boolean' } },
});

const token = process.env.SUPABASE_ACCESS_TOKEN;

if (!values.ref || !/^[a-z0-9]{20}$/.test(values.ref))
    throw new Error('--ref <supabase project ref> is required (20 characters)');

if (!token) throw new Error('SUPABASE_ACCESS_TOKEN is required');

const dir = new URL('../../supabase/email-templates/', import.meta.url);

const subjects = JSON.parse(
    readFileSync(new URL('subjects.json', dir), 'utf8')
);

const body = {};

for (const [key, subject] of Object.entries(subjects)) {
    body[`mailer_subjects_${key}`] = subject;
    body[`mailer_templates_${key}_content`] = readFileSync(
        new URL(`${key}.html`, dir),
        'utf8'
    );
}

const url = `https://api.supabase.com/v1/projects/${values.ref}/config/auth`;

async function request(init) {
    const res = await fetch(url, {
        ...init,
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);

    return res.json();
}

console.log(`target: Supabase project ${values.ref}`);

const current = await request({ method: 'GET' });

const changed = Object.keys(body).filter((key) => current[key] !== body[key]);

for (const key of changed)
    console.log(
        `  ${key}: ${current[key]?.length ?? 0} -> ${body[key].length} chars`
    );

if (!changed.length) console.log('nothing to change');
else if (!values.yes)
    console.log(`dry run: ${changed.length} fields differ, --yes writes them`);
else {
    await request({ method: 'PATCH', body: JSON.stringify(body) });
    console.log(`updated ${changed.length} fields`);
}
