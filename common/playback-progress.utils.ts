/**
 * Shared compatible-version rule for saved playback progress: a position saved
 * against a file with a different runtime can look near the end in the opened
 * file, so a record is only compatible when its saved duration is within
 * 2 seconds of the opened file's duration. Unknown durations (missing, null,
 * or `<= 0`) cannot rule a record out — they fit any opened file.
 */
export function progressDurationFits(savedDuration: number | null | undefined, openedDuration: number | null | undefined): boolean {
	const saved = savedDuration ?? 0;
	const opened = openedDuration ?? 0;

	return saved <= 0 || opened <= 0 || Math.abs(saved - opened) <= 2;
}

/**
 * First saved progress whose duration fits the opened file (see
 * {@link progressDurationFits}); null/undefined candidates are skipped, and
 * `null` is returned when no candidate fits.
 */
export function selectCompatibleProgress<T extends { duration?: number | null | undefined }>(
	candidates: ReadonlyArray<T | null | undefined>,
	openedDuration: number | null | undefined,
): T | null {
	for (const candidate of candidates) {
		if (!candidate) continue;

		if (progressDurationFits(candidate.duration, openedDuration)) return candidate;
	}

	return null;
}
