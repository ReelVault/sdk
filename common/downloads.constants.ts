/** Lifecycle of an offline download job. */
export const DOWNLOAD_STATUSES = ["pending", "processing", "completed", "failed", "cancelled"] as const;

export type DownloadStatus = (typeof DOWNLOAD_STATUSES)[number];
