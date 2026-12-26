import {
    FEEDBACK_BUCKET,
    FEEDBACK_IMAGE_TYPES,
    FEEDBACK_MAX_IMAGE_BYTES,
} from '@/lib/constants/platform/feedback';
import { createAdminClient } from '@/lib/supabase/admin';
import { ensureBucket } from '@/lib/supabase/buckets';

const pathPattern = /^[a-f0-9-]+\/[a-f0-9]{32}\.(png|jpg|webp)$/;

export async function createFeedbackUploadTicket(
    userId: string,
    contentType: keyof typeof FEEDBACK_IMAGE_TYPES
) {
    const admin = createAdminClient();

    const ensured = await ensureBucket(admin, FEEDBACK_BUCKET, {
        public: false,
        fileSizeLimit: FEEDBACK_MAX_IMAGE_BYTES,
        allowedMimeTypes: Object.keys(FEEDBACK_IMAGE_TYPES),
    });

    if (!ensured.ok) throw new Error('FEEDBACK_STORAGE_UNAVAILABLE');

    const path = `${userId}/${crypto.randomUUID().replace(/-/g, '')}.${FEEDBACK_IMAGE_TYPES[contentType]}`;

    const { data, error } = await admin.storage
        .from(FEEDBACK_BUCKET)
        .createSignedUploadUrl(path);

    if (error || !data) throw new Error('FEEDBACK_STORAGE_UNAVAILABLE');

    return { bucket: FEEDBACK_BUCKET, path: data.path, token: data.token };
}

export async function verifyFeedbackAttachments(
    userId: string,
    paths: string[]
): Promise<boolean> {
    if (paths.length > 5 || new Set(paths).size !== paths.length) return false;

    if (
        paths.some(
            (path) => !path.startsWith(`${userId}/`) || !pathPattern.test(path)
        )
    )
        return false;

    const storage = createAdminClient().storage.from(FEEDBACK_BUCKET);

    for (const path of paths) {
        const { data, error } = await storage.info(path);

        if (
            error ||
            !data ||
            (data.size ?? Infinity) > FEEDBACK_MAX_IMAGE_BYTES ||
            !Object.keys(FEEDBACK_IMAGE_TYPES).includes(data.contentType ?? '')
        )
            return false;
    }

    return true;
}

export async function createFeedbackImageUrls(paths: string[]) {
    const storage = createAdminClient().storage.from(FEEDBACK_BUCKET);

    const results = await Promise.all(
        paths.map((path) => storage.createSignedUrl(path, 60 * 10))
    );

    return results.map(({ data, error }) =>
        !error && data ? data.signedUrl : null
    );
}
