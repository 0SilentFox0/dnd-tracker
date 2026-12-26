import { API_ERRORS } from '@/lib/constants/api-errors';
import { createAdminClient } from '@/lib/supabase/admin';
import { ensureBucket } from '@/lib/supabase/buckets';
import { removeObjects } from '@/lib/supabase/storage/remove-objects';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';
import { bucketObjectPath } from '@/lib/utils/common/image-url';
import type { Result } from '@/types/common';
import type { SlideUploadTicket } from '@/types/media/show';

const LIST_PAGE = 100;

const LIST_MAX_PAGES = 100;

type Admin = ReturnType<typeof createAdminClient>;

interface ImageBucketConfig<T extends string> {
    bucket: string;
    maxBytes: number;
    formats: Record<T, string>;
    bucketTypes: readonly string[];
    logTag: string;
}

export function imageBucketStorage<T extends string>({
    bucket,
    maxBytes,
    formats,
    bucketTypes,
    logTag,
}: ImageBucketConfig<T>) {
    const objectName = new RegExp(
        `^[a-f0-9]{32}\\.(${Object.values<string>(formats).join('|')})$`
    );

    /** Bucket-level limit and types; call before mirroring so a bucket is never created without limits. */
    const ensure = (supabase: Admin) =>
        ensureBucket(supabase, bucket, {
            public: true,
            fileSizeLimit: maxBytes,
            allowedMimeTypes: [...bucketTypes],
        });

    async function createTicket(
        ownerId: string,
        contentType: T
    ): Promise<Result<SlideUploadTicket>> {
        const supabase = createAdminClient();

        const ensured = await ensure(supabase);

        if (!ensured.ok) {
            console.warn(`[${logTag}] ensure bucket failed`, ensured.message);

            return { ok: false, message: API_ERRORS.INTERNAL };
        }

        const storage = supabase.storage.from(bucket);

        const path = `${ownerId}/${crypto.randomUUID().replace(/-/g, '')}.${formats[contentType]}`;

        const { data, error } = await storage.createSignedUploadUrl(path);

        if (error || !data) {
            console.warn(`[${logTag}] signed upload failed`, error?.message);

            return { ok: false, message: API_ERRORS.INTERNAL };
        }

        return {
            ok: true,
            value: {
                bucket,
                path: data.path,
                token: data.token,
                contentType,
                publicUrl: storage.getPublicUrl(data.path).data.publicUrl,
            },
        };
    }

    function ownedPath(ownerId: string, url: string): string | null {
        if (!isHostedOnProjectStorage(url)) return null;

        const path = bucketObjectPath(url, bucket);

        return path?.startsWith(`${ownerId}/`) &&
            objectName.test(path.slice(ownerId.length + 1))
            ? path
            : null;
    }

    async function remove(
        ownerId: string,
        urls: string[],
        options: { strict?: boolean } = {}
    ): Promise<void> {
        const paths = urls.flatMap((url) => ownedPath(ownerId, url) ?? []);

        if (paths.length === 0) return;

        try {
            const { error } = await removeObjects(
                createAdminClient().storage.from(bucket),
                paths
            );

            if (error && options.strict)
                throw new Error('Failed to clean up media');

            if (error)
                console.warn(`[${logTag}] remove failed`, paths, error.message);
        } catch (e) {
            if (options.strict) throw new Error('Failed to clean up media');

            console.warn(`[${logTag}] remove failed`, paths, e);
        }
    }

    async function list(
        ownerId: string
    ): Promise<{ name: string; createdAt: number }[]> {
        const storage = createAdminClient().storage.from(bucket);

        const files: { name: string; createdAt: number }[] = [];

        for (let page = 0; page < LIST_MAX_PAGES; page += 1) {
            const offset = page * LIST_PAGE;

            const { data, error } = await storage.list(ownerId, {
                limit: LIST_PAGE,
                offset,
            });

            if (error) throw new Error('Failed to list media');

            for (const f of data ?? [])
                if (objectName.test(f.name))
                    files.push({
                        name: f.name,
                        createdAt: Date.parse(f.created_at ?? '') || Date.now(),
                    });

            if ((data?.length ?? 0) < LIST_PAGE) break;
        }

        return files;
    }

    async function removeNames(ownerId: string, names: string[]) {
        const valid = names.filter((n) => objectName.test(n));

        if (valid.length === 0) return;

        const { error } = await removeObjects(
            createAdminClient().storage.from(bucket),
            valid.map((n) => `${ownerId}/${n}`)
        );

        if (error) throw new Error('Failed to clean up media');
    }

    return { ensure, createTicket, ownedPath, remove, list, removeNames };
}
