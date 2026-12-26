import {
    BATTLE_TRACK_GROUP,
    OTHER_TRACK_GROUP,
    splitTrackTitle,
    trackGroupName,
} from './playlist-groups';
import { trackLink } from './track-link';
import { parseYoutubeId } from './youtube-id';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { TRACK_CATEGORY_MAX, TRACK_TITLE_MAX } from '@/lib/constants/media/music';
import { OTHER_TITLE_KEYWORD } from '@/lib/constants/media/track-title-conventions';
import type { CampaignTrack, UpdateTrackData } from '@/types/media/audio';

export interface TrackDraft {
    group: string;
    name: string;
    url: string;
    durationSec: string;
}

type TrackDraftError = { title?: string; category?: string; url?: string; durationSec?: string };

export type TrackPatchResult =
    | { ok: true; patch: UpdateTrackData }
    | { ok: false; error: TrackDraftError };

export function trackToDraft(track: CampaignTrack): TrackDraft {
    const category = track.category?.trim();

    // a battle title keeps its faction prefix and the reserved battle group instead of moving into `category`
    const whole = !!category || trackGroupName(track.title) === BATTLE_TRACK_GROUP;

    return {
        group: category ?? (whole ? '' : splitTrackTitle(track.title).group),
        name: whole ? track.title : splitTrackTitle(track.title).name,
        url: trackLink(track) ?? '',
        durationSec: track.durationSec ? String(track.durationSec) : '',
    };
}

export function buildTrackPatch(
    track: CampaignTrack,
    draft: TrackDraft
): TrackPatchResult {
    const patch: UpdateTrackData = {};

    const error: TrackDraftError = {};

    const title = draft.name.trim();

    const group = draft.group.trim();

    const initial = trackToDraft(track);

    if (title !== initial.name || group !== initial.group) {
        const category =
            group === OTHER_TITLE_KEYWORD || group === OTHER_TRACK_GROUP
                ? null
                : group || null;

        if (title.length > TRACK_TITLE_MAX)
            error.title = API_ERRORS.TRACK_TITLE_TOO_LONG;
        else if (title && title !== track.title) patch.title = title;

        if (category && category.length > TRACK_CATEGORY_MAX)
            error.category = API_ERRORS.TRACK_CATEGORY_TOO_LONG;
        else if (category !== (track.category?.trim() || null))
            patch.category = category;
    }

    if (
        track.kind === 'youtube' &&
        draft.url.trim() !== (trackLink(track) ?? '')
    ) {
        const id = parseYoutubeId(draft.url);

        if (!id) error.url = API_ERRORS.YOUTUBE_URL_INVALID;
        else if (id !== track.youtubeId) patch.url = draft.url.trim();
    }

    const raw = draft.durationSec.trim();

    if (raw !== (track.durationSec ? String(track.durationSec) : '')) {
        const sec = Number(raw);

        if (raw && !(Number.isInteger(sec) && sec > 0 && sec <= 86_400))
            error.durationSec = API_ERRORS.TRACK_DURATION_INVALID;
        else patch.durationSec = raw ? sec : null;
    }

    if (!title) return { ok: false, error };

    return Object.keys(error).length > 0
        ? { ok: false, error }
        : { ok: true, patch };
}
