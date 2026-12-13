import type { PluginEnqueueOptions, PluginJobDefinition, PluginJobHandle } from "../../plugin/jobs";
import type { PluginCapabilityName } from "../../plugin/vocabulary";
import type { EnqueuedPluginJob } from "../types";

export function registerJob(
	registeredJobs: PluginJobDefinition[],
	useCapability: (capability: PluginCapabilityName) => void,
	definition: PluginJobDefinition,
): Promise<void> {
	useCapability("jobs");
	registeredJobs.push(definition);

	return Promise.resolve();
}

export function enqueueJob(
	enqueuedJobs: EnqueuedPluginJob[],
	useCapability: (capability: PluginCapabilityName) => void,
	name: string,
	data: unknown,
	options?: PluginEnqueueOptions,
): Promise<PluginJobHandle> {
	useCapability("jobs");
	enqueuedJobs.push({ name, data, options });

	return Promise.resolve({ id: crypto.randomUUID(), name, operationId: options?.operationId });
}

export function enqueueManyJobs(
	enqueuedJobs: EnqueuedPluginJob[],
	useCapability: (capability: PluginCapabilityName) => void,
	name: string,
	items: Array<{ data: unknown; options?: PluginEnqueueOptions }>,
	commonOptions?: { operationId?: string; reference?: { type: string; id: string } },
): Promise<PluginJobHandle[]> {
	useCapability("jobs");
	const handles: PluginJobHandle[] = [];
	const opId = commonOptions?.operationId ?? crypto.randomUUID();
	for (const item of items) {
		const opts = { ...item.options, operationId: item.options?.operationId ?? opId };
		enqueuedJobs.push({ name, data: item.data, options: opts });
		handles.push({ id: crypto.randomUUID(), name, operationId: opId });
	}

	return Promise.resolve(handles);
}
