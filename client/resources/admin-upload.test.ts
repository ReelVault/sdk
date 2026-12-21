import { describe, expect, test } from "bun:test";

import { type ClientConfig, NetworkError, ReelVaultClient, ReelVaultError, ReelVaultValidationError, TimeoutError } from "../index";
import type { InstallPluginArchiveOptions } from "./admin/plugin-upload";

/** Minimal XHR stand-in: installPluginArchive uses it for upload progress. */
class FakeXhr {
	static instances: FakeXhr[] = [];
	/** When set, `open` throws it, standing in for the platform refusing the method. */
	static openError: Error | null = null;
	/** When set, `setRequestHeader` throws it, standing in for the platform refusing a header. */
	static headerError: Error | null = null;
	readonly listeners = new Map<string, Array<() => void>>();
	readonly upload = { addEventListener: (): void => undefined };
	readonly headers = new Map<string, string>();
	status = 0;
	statusText = "";
	responseText = "";
	timeout = 0;
	withCredentials = false;
	aborted = false;
	openedMethod = "";
	openedUrl = "";
	sentBody: BodyInit | null | undefined;
	responseRequestId: string | null = "req-1";

	constructor() {
		FakeXhr.instances.push(this);
	}

	open(method: string, url: string): void {
		if (FakeXhr.openError) throw FakeXhr.openError;
		this.openedMethod = method;
		this.openedUrl = url;
	}
	setRequestHeader(name: string, value: string): void {
		if (FakeXhr.headerError) throw FakeXhr.headerError;
		this.headers.set(name.toLowerCase(), value);
	}
	send(body?: BodyInit | null): void {
		this.sentBody = body;
	}
	abort(): void {
		this.aborted = true;
		this.fire("abort");
	}
	getResponseHeader(name: string): string | null {
		return name === "x-request-id" ? this.responseRequestId : null;
	}
	addEventListener(type: string, listener: () => void): void {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
	}
	fire(type: string): void {
		for (const listener of this.listeners.get(type) ?? []) listener();
	}
}

const ORIGIN = "http://reelvault.test";
const SERVER_ACCEPTED_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

const installSuccess = JSON.stringify({ pluginId: "plugin-1", version: "1.0.0", upgraded: false });

function withFakeXhr(
	run: (
		start: (options?: InstallPluginArchiveOptions) => Promise<unknown>,
		last: () => FakeXhr,
		client: () => ReelVaultClient,
	) => Promise<void>,
	config: Omit<ClientConfig, "baseUrl"> = {},
): Promise<void> {
	const original = globalThis.XMLHttpRequest;
	globalThis.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
	FakeXhr.instances = [];
	FakeXhr.openError = null;
	FakeXhr.headerError = null;
	let created: ReelVaultClient | undefined;

	const start = (options?: InstallPluginArchiveOptions): Promise<unknown> => {
		created = new ReelVaultClient({ baseUrl: ORIGIN, ...config });

		return created.admin.pluginUpload.installPluginArchive(new File(["zip"], "plugin.zip"), undefined, options);
	};

	return run(
		start,
		() => FakeXhr.instances.at(-1) as FakeXhr,
		() => created as ReelVaultClient,
	).finally(() => {
		globalThis.XMLHttpRequest = original;
	});
}

/** Waits until the Nth upload attempt has created its request (a 401 resend creates it after the refresh). */
async function untilInstances(count: number): Promise<void> {
	for (let tick = 0; tick < 100 && FakeXhr.instances.length < count; tick++) {
		await new Promise((resolve) => {
			setTimeout(resolve, 1);
		});
	}
}

function answer401(xhr: FakeXhr): void {
	xhr.status = 401;
	xhr.statusText = "Unauthorized";
	xhr.responseText = JSON.stringify({ message: "expired" });
	xhr.fire("load");
}

describe("installPluginArchive errors", () => {
	test("an HTTP failure is a ReelVaultError with status, code, url and request id", async () => {
		await withFakeXhr(async (start, last) => {
			const pending = start();
			const xhr = last();
			xhr.status = 422;
			xhr.statusText = "Unprocessable Entity";
			xhr.responseText = JSON.stringify({ message: "bad archive", code: "plugin.invalid_archive" });
			xhr.fire("load");

			await expect(pending).rejects.toMatchObject({
				name: "ReelVaultError",
				status: 422,
				code: "plugin.invalid_archive",
				url: `${ORIGIN}/v1/admin/plugins/uploads`,
				requestId: "req-1",
				method: "POST",
				attempt: 0,
			});
			await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
		});
	});

	test("a plain-text error body keeps the server message", async () => {
		await withFakeXhr(async (start, last) => {
			const pending = start();
			const xhr = last();
			xhr.status = 500;
			xhr.statusText = "Internal Server Error";
			xhr.responseText = "disk full";
			xhr.fire("load");

			await expect(pending).rejects.toMatchObject({ message: expect.stringContaining("HTTP 500: disk full") });
		});
	});

	test("an unexpected 2xx body is a ReelVaultError, not a plain Error", async () => {
		await withFakeXhr(async (start, last) => {
			const pending = start();
			const xhr = last();
			xhr.status = 200;
			xhr.responseText = JSON.stringify({ ok: true });
			xhr.fire("load");

			await expect(pending).rejects.toBeInstanceOf(ReelVaultError);
			await expect(pending).rejects.toMatchObject({ status: 200, method: "POST", attempt: 0 });
		});
	});

	test("network failures and timeouts keep their structured types", async () => {
		await withFakeXhr(async (start, last) => {
			const network = start();
			last().fire("error");
			await expect(network).rejects.toBeInstanceOf(NetworkError);
			await expect(network).rejects.toMatchObject({ method: "POST", attempt: 0 });

			const timeout = start();
			last().fire("timeout");
			await expect(timeout).rejects.toMatchObject({ timeout: 120_000, method: "POST", attempt: 0 });
			await expect(timeout).rejects.toBeInstanceOf(TimeoutError);
		});
	});

	test("merged default, per-call and interceptor headers are sent, with the 120s floor over a short configured timeout", async () => {
		let responseInterceptorCalls = 0;
		await withFakeXhr(
			async (start, last) => {
				const pending = start({ headers: { "x-shared": "per-call" } });
				await untilInstances(1);
				const xhr = last();

				expect(xhr.headers.get("x-default")).toBe("default-value");
				expect(xhr.headers.get("x-shared")).toBe("per-call");
				expect(xhr.headers.get("x-interceptor")).toBe("yes");
				expect(xhr.headers.get("authorization")).toBe("Bearer old-token");
				expect(xhr.timeout).toBe(120_000);
				expect(xhr.sentBody).toBeInstanceOf(FormData);

				xhr.status = 200;
				xhr.responseText = installSuccess;
				xhr.fire("load");

				await expect(pending).resolves.toMatchObject({ pluginId: "plugin-1" });
				// Response interceptors operate on a fetch Response and never run on the XHR path.
				expect(responseInterceptorCalls).toBe(0);
			},
			{
				accessToken: "old-token",
				headers: { "x-default": "default-value", "x-shared": "default-value" },
				timeout: 5_000,
				requestInterceptors: [
					(url, options) => {
						const headers = new Headers(options.headers);
						headers.set("x-interceptor", "yes");

						return { url, options: { ...options, headers } };
					},
				],
				responseInterceptors: [
					(response) => {
						responseInterceptorCalls++;

						return response;
					},
				],
			},
		);
	});

	test("an explicit timeoutMs wins over the configured timeout and the floor", async () => {
		await withFakeXhr(async (start, last) => {
			const pending = start({ timeoutMs: 7_000 });
			expect(last().timeout).toBe(7_000);
			last().fire("error");
			await expect(pending).rejects.toBeInstanceOf(NetworkError);
		});
	});

	test("the upload sends a server-safe x-request-id, keeps it across a resend and falls back to it when the server echoes none", async () => {
		await withFakeXhr(
			async (start, last) => {
				const pending = start({ headers: { "x-request-id": "upload-id" } });
				const first = last();
				expect(first.headers.get("x-request-id")).toBe("upload-id");

				first.status = 401;
				first.statusText = "Unauthorized";
				first.responseText = JSON.stringify({ message: "expired" });
				first.fire("load");

				await untilInstances(2);
				const second = FakeXhr.instances[1] as FakeXhr;
				expect(second.headers.get("x-request-id")).toBe("upload-id");
				second.responseRequestId = null;
				second.status = 503;
				second.statusText = "Service Unavailable";
				second.responseText = JSON.stringify({ message: "down" });
				second.fire("load");

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 503, requestId: "upload-id" });
			},
			{ accessToken: "old-token", onTokenExpired: () => "new-token" },
		);
	});

	test("the upload mints a server-safe x-request-id and replaces an invalid caller id", async () => {
		await withFakeXhr(async (start, last) => {
			const minted = start();
			const first = last();
			const mintedId = first.headers.get("x-request-id");
			expect(mintedId).toMatch(SERVER_ACCEPTED_REQUEST_ID);
			first.fire("error");
			await expect(minted).rejects.toBeInstanceOf(NetworkError);

			const replaced = start({ headers: { "x-request-id": "" } });
			const second = last();
			const replacement = second.headers.get("x-request-id");
			expect(replacement).toMatch(SERVER_ACCEPTED_REQUEST_ID);
			expect(replacement).not.toBe("");
			second.fire("error");
			await expect(replaced).rejects.toBeInstanceOf(NetworkError);
		});
	});

	test("a 401 refreshes the token once and resends with a rebuilt form body", async () => {
		let refreshes = 0;
		await withFakeXhr(
			async (start, last, client) => {
				const pending = start();
				const first = last();
				expect(first.headers.get("authorization")).toBe("Bearer old-token");

				first.status = 401;
				first.statusText = "Unauthorized";
				first.responseText = JSON.stringify({ message: "expired" });
				first.fire("load");

				await untilInstances(2);
				const second = FakeXhr.instances[1] as FakeXhr;
				expect(refreshes).toBe(1);
				expect(client().getAccessToken()).toBe("new-token");
				expect(second.headers.get("authorization")).toBe("Bearer new-token");
				expect(second.sentBody).toBeInstanceOf(FormData);
				if (second.sentBody instanceof FormData) expect(second.sentBody.get("file")).toBeInstanceOf(File);

				second.status = 200;
				second.responseText = installSuccess;
				second.fire("load");

				await expect(pending).resolves.toMatchObject({ pluginId: "plugin-1", version: "1.0.0" });
				expect(FakeXhr.instances).toHaveLength(2);
			},
			{
				accessToken: "old-token",
				onTokenExpired: () => {
					refreshes++;

					return "new-token";
				},
			},
		);
	});

	test("a second 401 after the resend rejects without a third send", async () => {
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				last().status = 401;
				last().statusText = "Unauthorized";
				last().responseText = JSON.stringify({ message: "expired" });
				last().fire("load");

				await untilInstances(2);
				const second = FakeXhr.instances[1] as FakeXhr;
				second.status = 401;
				second.statusText = "Unauthorized";
				second.responseText = JSON.stringify({ message: "still expired" });
				second.fire("load");

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 401, method: "POST", attempt: 1 });
				await new Promise((resolve) => {
					setTimeout(resolve, 5);
				});
				expect(FakeXhr.instances).toHaveLength(2);
			},
			{ accessToken: "old-token", onTokenExpired: () => "new-token" },
		);
	});

	test("maxTokenRefreshAttempts: 0 sends no refresh and no resend after a 401", async () => {
		let refreshes = 0;
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				answer401(last());

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 401 });
				expect(refreshes).toBe(0);
				expect(FakeXhr.instances).toHaveLength(1);
			},
			{
				accessToken: "old-token",
				maxTokenRefreshAttempts: 0,
				onTokenExpired: () => {
					refreshes++;

					return "new-token";
				},
			},
		);
	});

	test("maxTokenRefreshAttempts: 2 refreshes twice and succeeds on the third send", async () => {
		let refreshes = 0;
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				answer401(last());

				await untilInstances(2);
				expect(refreshes).toBe(1);
				const second = FakeXhr.instances[1] as FakeXhr;
				expect(second.headers.get("authorization")).toBe("Bearer new-token-1");
				answer401(second);

				await untilInstances(3);
				expect(refreshes).toBe(2);
				const third = FakeXhr.instances[2] as FakeXhr;
				expect(third.headers.get("authorization")).toBe("Bearer new-token-2");
				third.status = 200;
				third.responseText = installSuccess;
				third.fire("load");

				await expect(pending).resolves.toMatchObject({ pluginId: "plugin-1", version: "1.0.0" });
				expect(FakeXhr.instances).toHaveLength(3);
			},
			{
				accessToken: "old-token",
				maxTokenRefreshAttempts: 2,
				onTokenExpired: () => {
					refreshes++;

					return `new-token-${refreshes}`;
				},
			},
		);
	});

	test("maxTokenRefreshAttempts: 2 rejects after the second resend also answers 401", async () => {
		let refreshes = 0;
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				answer401(last());

				await untilInstances(2);
				answer401(FakeXhr.instances[1] as FakeXhr);

				await untilInstances(3);
				answer401(FakeXhr.instances[2] as FakeXhr);

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 401 });
				await new Promise((resolve) => {
					setTimeout(resolve, 5);
				});
				expect(refreshes).toBe(2);
				expect(FakeXhr.instances).toHaveLength(3);
			},
			{
				accessToken: "old-token",
				maxTokenRefreshAttempts: 2,
				onTokenExpired: () => {
					refreshes++;

					return `new-token-${refreshes}`;
				},
			},
		);
	});

	test("maxTokenRefreshAttempts NaN and Infinity fall back to one refresh, like the default", async () => {
		for (const attempts of [Number.NaN, Number.POSITIVE_INFINITY]) {
			let refreshes = 0;
			await withFakeXhr(
				async (start, last) => {
					const pending = start();
					answer401(last());

					await untilInstances(2);
					answer401(FakeXhr.instances[1] as FakeXhr);

					await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 401 });
					expect(refreshes).toBe(1);
					expect(FakeXhr.instances).toHaveLength(2);
				},
				{
					accessToken: "old-token",
					maxTokenRefreshAttempts: attempts,
					onTokenExpired: () => {
						refreshes++;

						return "new-token";
					},
				},
			);
		}
	});

	test("a negative maxTokenRefreshAttempts reads as zero refreshes", async () => {
		let refreshes = 0;
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				answer401(last());

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 401 });
				expect(refreshes).toBe(0);
				expect(FakeXhr.instances).toHaveLength(1);
			},
			{
				accessToken: "old-token",
				maxTokenRefreshAttempts: -1,
				onTokenExpired: () => {
					refreshes++;

					return "new-token";
				},
			},
		);
	});

	test("aborting the signal aborts the upload in flight and rejects with the signal's reason", async () => {
		await withFakeXhr(async (start, last) => {
			const controller = new AbortController();
			const pending = start({ signal: controller.signal });
			const xhr = last();

			controller.abort();

			expect(xhr.aborted).toBe(true);
			await expect(pending).rejects.toMatchObject({ name: "AbortError" });
		});
	});

	test("aborting with a custom reason rejects with that reason, like the fetch transport", async () => {
		await withFakeXhr(async (start, last) => {
			const controller = new AbortController();
			const reason = new Error("caller cancelled the upload");
			const pending = start({ signal: controller.signal });
			const xhr = last();

			controller.abort(reason);

			expect(xhr.aborted).toBe(true);
			await expect(pending).rejects.toBe(reason);
		});
	});

	test("a pre-aborted signal substituted by a request interceptor rejects with its reason before anything is sent", async () => {
		const reason = new Error("interceptor cancelled the upload");
		const controller = new AbortController();
		controller.abort(reason);

		await withFakeXhr(
			async (start) => {
				await expect(start()).rejects.toBe(reason);
				expect(FakeXhr.instances).toHaveLength(0);
			},
			{
				requestInterceptors: [(url, options) => ({ url, options: { ...options, signal: controller.signal } })],
			},
		);
	});

	test("a pre-aborted caller signal does not stop the upload before a fresh signal substituted by an interceptor", async () => {
		const caller = new AbortController();
		caller.abort(new Error("caller cancelled before the upload"));
		let interceptorRan = false;

		await withFakeXhr(
			async (start, last) => {
				const pending = start({ signal: caller.signal });
				await untilInstances(1);
				expect(interceptorRan).toBe(true);
				const xhr = last();
				expect(xhr.aborted).toBe(false);

				xhr.status = 200;
				xhr.responseText = installSuccess;
				xhr.fire("load");

				await expect(pending).resolves.toMatchObject({ pluginId: "plugin-1" });
			},
			{
				requestInterceptors: [
					(url, options) => {
						interceptorRan = true;

						return { url, options: { ...options, signal: new AbortController().signal } };
					},
				],
			},
		);
	});

	test("a pre-aborted caller signal with no substitution still rejects with its reason before anything is sent", async () => {
		const reason = new Error("caller cancelled before the upload");
		const caller = new AbortController();
		caller.abort(reason);

		await withFakeXhr(async (start) => {
			await expect(start({ signal: caller.signal })).rejects.toBe(reason);
			expect(FakeXhr.instances).toHaveLength(0);
		});
	});

	test("the method substituted by a request interceptor is the method the upload opens with", async () => {
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				await untilInstances(1);
				const xhr = last();
				expect(xhr.openedMethod).toBe("PUT");

				xhr.status = 200;
				xhr.responseText = installSuccess;
				xhr.fire("load");

				await expect(pending).resolves.toMatchObject({ pluginId: "plugin-1" });
			},
			{
				requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			},
		);
	});

	test("a lower-case method substituted by a request interceptor opens and reports in upper case", async () => {
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				await untilInstances(1);
				const xhr = last();
				expect(xhr.openedMethod).toBe("PUT");

				xhr.status = 422;
				xhr.statusText = "Unprocessable Entity";
				xhr.responseText = JSON.stringify({ message: "bad archive" });
				xhr.fire("load");

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 422, method: "PUT" });

				const network = start();
				await untilInstances(2);
				const second = last();
				expect(second.openedMethod).toBe("PUT");
				second.fire("error");

				await expect(network).rejects.toMatchObject({ name: "NetworkError", method: "PUT" });
			},
			{
				requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "put" } })],
			},
		);
	});

	test("aborting a signal substituted by a request interceptor aborts the upload with its reason, and the caller's own signal no longer governs", async () => {
		const caller = new AbortController();
		const interceptorController = new AbortController();
		const reason = new Error("interceptor cancelled the upload");

		await withFakeXhr(
			async (start, last) => {
				const pending = start({ signal: caller.signal });
				await untilInstances(1);
				const xhr = last();

				caller.abort(new Error("caller cancellation the interceptor replaced"));
				expect(xhr.aborted).toBe(false);

				interceptorController.abort(reason);
				expect(xhr.aborted).toBe(true);
				await expect(pending).rejects.toBe(reason);
			},
			{
				requestInterceptors: [(url, options) => ({ url, options: { ...options, signal: interceptorController.signal } })],
			},
		);
	});

	test("aborting the substituted signal while a 401 refresh waits abandons the refresh with its reason as the cause", async () => {
		const controller = new AbortController();
		const reason = new Error("interceptor cancelled the upload");
		const refreshCalls: string[] = [];

		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				await untilInstances(1);
				answer401(last());

				for (let tick = 0; tick < 100 && refreshCalls.length === 0; tick++) {
					await new Promise((resolve) => {
						setTimeout(resolve, 1);
					});
				}
				expect(refreshCalls).toHaveLength(1);

				controller.abort(reason);

				const failure = await pending.then(
					() => undefined,
					(error: unknown) => error,
				);
				expect(failure).toBeInstanceOf(ReelVaultError);
				expect(failure).toMatchObject({ status: 401 });
				expect((failure as ReelVaultError).cause).toBe(reason);
				expect(FakeXhr.instances).toHaveLength(1);
			},
			{
				accessToken: "old-token",
				onTokenExpired: () => {
					refreshCalls.push("started");

					return new Promise<string>(() => {
						/* never settles: the refresh stays in flight until the abort abandons it */
					});
				},
				requestInterceptors: [(url, options) => ({ url, options: { ...options, signal: controller.signal } })],
			},
		);
	});

	test("errors report the method the upload opened with when an interceptor substituted it", async () => {
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				await untilInstances(1);
				const xhr = last();
				expect(xhr.openedMethod).toBe("PUT");
				xhr.status = 422;
				xhr.statusText = "Unprocessable Entity";
				xhr.responseText = JSON.stringify({ message: "bad archive" });
				xhr.fire("load");

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 422, method: "PUT" });

				const network = start();
				await untilInstances(2);
				last().fire("error");
				const failure = await network.then(
					() => null,
					(error: unknown) => error,
				);
				expect(failure).toBeInstanceOf(NetworkError);
				expect(failure).toMatchObject({ method: "PUT" });
			},
			{
				requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "PUT" } })],
			},
		);
	});

	test("an HTTP failure after a 401 resend reports attempt 1, like the fetch transport", async () => {
		let refreshes = 0;
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				answer401(last());

				await untilInstances(2);
				const second = FakeXhr.instances[1] as FakeXhr;
				second.status = 422;
				second.statusText = "Unprocessable Entity";
				second.responseText = JSON.stringify({ message: "bad archive" });
				second.fire("load");

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 422, method: "POST", attempt: 1 });
				expect(refreshes).toBe(1);
				expect(FakeXhr.instances).toHaveLength(2);
			},
			{
				accessToken: "old-token",
				onTokenExpired: () => {
					refreshes++;

					return "new-token";
				},
			},
		);
	});

	test("network and timeout failures after a 401 resend report attempt 1, like the fetch transport", async () => {
		await withFakeXhr(
			async (start, last) => {
				const network = start();
				answer401(last());

				await untilInstances(2);
				(FakeXhr.instances[1] as FakeXhr).fire("error");

				await expect(network).rejects.toBeInstanceOf(NetworkError);
				await expect(network).rejects.toMatchObject({ method: "POST", attempt: 1 });

				const timeout = start();
				await untilInstances(3);
				answer401(last());

				await untilInstances(4);
				(FakeXhr.instances[3] as FakeXhr).fire("timeout");

				await expect(timeout).rejects.toBeInstanceOf(TimeoutError);
				await expect(timeout).rejects.toMatchObject({ method: "POST", attempt: 1, timeout: 120_000 });
			},
			{ accessToken: "old-token", onTokenExpired: () => "new-token" },
		);
	});

	test("an empty method an interceptor substitutes opens and reports as the upload's POST", async () => {
		await withFakeXhr(
			async (start, last) => {
				const pending = start();
				await untilInstances(1);
				const xhr = last();
				expect(xhr.openedMethod).toBe("POST");

				xhr.status = 422;
				xhr.statusText = "Unprocessable Entity";
				xhr.responseText = JSON.stringify({ message: "bad archive" });
				xhr.fire("load");

				await expect(pending).rejects.toMatchObject({ name: "ReelVaultError", status: 422, method: "POST", attempt: 0 });
			},
			{
				requestInterceptors: [(url, options) => ({ url, options: { ...options, method: "" } })],
			},
		);
	});

	test("a platform failure setting the request up rejects with NetworkError, not the raw platform error", async () => {
		await withFakeXhr(async (start) => {
			const refusedMethod = new DOMException("method refused", "SyntaxError");
			FakeXhr.openError = refusedMethod;
			const openFailure = await start().then(
				() => null,
				(error: unknown) => error,
			);
			expect(openFailure).toBeInstanceOf(NetworkError);
			expect(openFailure).not.toBeInstanceOf(DOMException);
			expect(openFailure).toMatchObject({ method: "POST" });
			if (openFailure instanceof NetworkError) expect(openFailure.cause).toBe(refusedMethod);

			FakeXhr.openError = null;
			const refusedHeader = new DOMException("header refused", "SyntaxError");
			FakeXhr.headerError = refusedHeader;
			const headerFailure = await start({ headers: { "x-test": "1" } }).then(
				() => null,
				(error: unknown) => error,
			);
			expect(headerFailure).toBeInstanceOf(NetworkError);
			expect(headerFailure).not.toBeInstanceOf(DOMException);
			if (headerFailure instanceof NetworkError) expect(headerFailure.cause).toBe(refusedHeader);
		});
	});

	test("a negative timeoutMs rejects as a validation error naming the upload method and URL before any request is created; zero still means no timeout", async () => {
		await withFakeXhr(async (start, last) => {
			const failure = await start({ timeoutMs: -5 }).then(
				() => null,
				(error: unknown) => error,
			);
			expect(failure).toBeInstanceOf(ReelVaultValidationError);
			expect(failure).toMatchObject({ method: "POST", url: `${ORIGIN}/v1/admin/plugins/uploads` });
			expect(FakeXhr.instances).toHaveLength(0);

			const pending = start({ timeoutMs: 0 });
			expect(last().timeout).toBe(0);
			last().fire("error");
			await expect(pending).rejects.toBeInstanceOf(NetworkError);
		});
	});

	test("without XMLHttpRequest the upload rejects with NetworkError, not ReferenceError", async () => {
		await withFakeXhr(async (start) => {
			globalThis.XMLHttpRequest = undefined as unknown as typeof XMLHttpRequest;

			await expect(start()).rejects.toBeInstanceOf(NetworkError);
		});
	});
});
