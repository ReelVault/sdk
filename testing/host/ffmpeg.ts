import type { PluginTestHostFfmpegAnalyseResult } from "../types";

export interface FfmpegAnalyseResult {
	exitCode: number;
	stderr: string;
	stdout?: Uint8Array;
}

/** The stored analyse result as the capability returns it; an unset result is a clean, empty run. */
export function toFfmpegAnalyseResult(result: PluginTestHostFfmpegAnalyseResult | null | undefined): FfmpegAnalyseResult {
	if (!result) return { exitCode: 0, stderr: "" };

	return {
		exitCode: result.exitCode,
		stderr: result.stderr ?? "",
		...(result.stdout === undefined ? {} : { stdout: new Uint8Array(result.stdout) }),
	};
}
