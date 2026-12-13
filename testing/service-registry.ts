import {
	compareServiceVersions,
	isValidServiceId,
	isValidServiceRange,
	isValidServiceVersion,
	matchesServiceRange,
	type PluginServiceContract,
	type PluginServiceDescriptor,
	type PluginServices,
	type ServiceValue,
} from "../plugin/services";
import { fail } from "./errors";
import { TEST_PLUGIN_ID } from "./helpers";

/**
 * In-memory twin of the production service registry: same stable codes, same
 * highest-compatible-version resolution, no sandboxed copies of implementations.
 */
export class TestServiceRegistry implements PluginServices {
	private readonly registrations = new Map<string, Map<string, { pluginId: string; implementation: unknown }>>();
	private readonly gate: () => void;

	constructor(gate: () => void) {
		this.gate = gate;
	}

	provide<T>(contract: PluginServiceContract, implementation: ServiceValue<T>): () => void;
	provide(contract: PluginServiceContract, implementation: unknown): () => void {
		this.gate();
		if (!isValidServiceId(contract.id)) fail("validation", "plugin.service_invalid_id", "Invalid service id", { id: contract.id });
		if (!isValidServiceVersion(contract.version))
			fail("validation", "plugin.service_invalid_version", "Invalid service version", { version: contract.version });

		let versions = this.registrations.get(contract.id);
		if (!versions) {
			versions = new Map();
			this.registrations.set(contract.id, versions);
		}
		if (versions.has(contract.version))
			fail("conflict", "plugin.service_duplicate", `Service ${contract.id}@${contract.version} already provided`, {
				id: contract.id,
				version: contract.version,
			});

		const registration = { pluginId: TEST_PLUGIN_ID, implementation };
		versions.set(contract.version, registration);

		return () => {
			if (this.registrations.get(contract.id)?.get(contract.version) === registration)
				this.registrations.get(contract.id)?.delete(contract.version);
		};
	}

	get<T>(id: string, range?: string): ServiceValue<T> | undefined;
	get(id: string, range?: string): unknown {
		this.gate();
		if (!isValidServiceRange(range)) fail("validation", "plugin.service_invalid_range", "Invalid service range", { range: range ?? "" });

		const versions = this.registrations.get(id);
		if (!versions) return undefined;
		const matching = [...versions.entries()]
			.filter(([version]) => matchesServiceRange(version, range))
			.toSorted(([a], [b]) => compareServiceVersions(b, a));

		return matching[0]?.[1].implementation;
	}

	require<T>(id: string, range?: string): ServiceValue<T>;
	require(id: string, range?: string): unknown {
		const implementation = this.get(id, range);
		if (implementation === undefined) {
			const versions = this.registrations.get(id);
			fail(
				versions ? "validation" : "not_found",
				versions ? "plugin.service_incompatible" : "plugin.service_missing",
				versions ? `No compatible service: ${id}` : `Missing service: ${id}`,
				{ id },
			);
		}

		return implementation;
	}

	list(): PluginServiceDescriptor[] {
		this.gate();
		const descriptors: PluginServiceDescriptor[] = [];
		for (const [id, versions] of this.registrations) {
			for (const [version, registration] of versions) descriptors.push({ id, version, pluginId: registration.pluginId });
		}

		return descriptors.toSorted((a, b) => a.id.localeCompare(b.id) || compareServiceVersions(b.version, a.version));
	}
}
