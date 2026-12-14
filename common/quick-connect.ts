import { ReelVaultValidationError } from "../client/core/errors";

/** Length of a quick connect code without its separator. The server issues eight characters, shown as two groups of four. */
export const QUICK_CONNECT_CODE_LENGTH = 8;

const QUICK_CONNECT_GROUP_LENGTH = 4;

/** The characters a server code is made of. I, O, 0 and 1 are left out so a code read off a screen cannot be misread. */
const QUICK_CONNECT_ALPHABET = new Set("ABCDEFGHJKLMNPQRSTUVWXYZ23456789");

/** Everything but letters and digits. The server drops these from a code, so a typed or pasted code may carry them. */
const NON_ALPHANUMERIC_PATTERN = /[^0-9A-Za-z]/g;

const TRAILING_SLASH_PATTERN = /\/+$/;

/** A bare code contains none of these characters. Text that contains one is read as an address. */
const LINK_MARKER_PATTERN = /[/?#]/;

const SERVER_LINK_PATTERN = /^https?:\/\//i;

const QUICK_CONNECT_PATH = "quick-connect";

/** The page a link names, with or without its trailing slash. */
const QUICK_CONNECT_PATHS: ReadonlySet<string> = new Set([`/${QUICK_CONNECT_PATH}`, `/${QUICK_CONNECT_PATH}/`]);

const HTTP_PROTOCOLS = new Set(["http:", "https:"]);

const SERVER_PARAM = "server";

/** `pair` authorizes a code shown on a TV; `redeem` signs a device in with a code. */
export type QuickConnectKind = "pair" | "redeem";

export interface QuickConnectPayload {
	kind: QuickConnectKind;
	code: string;
	/** Base URL of the server the device should use, when the link names one. */
	server?: string | undefined;
}

/** Parameter names that carry a code, mapped to the kind each one means. The legacy query form uses the same names. */
const CODE_PARAM_KINDS = new Map<string, QuickConnectKind>([
	["code", "pair"],
	["redeem", "redeem"],
]);

/** Drops everything but letters and digits and upper-cases the rest. Letters and digits outside the alphabet stay for the caller to judge. */
function compactCode(value: unknown): string {
	if (typeof value !== "string") return "";

	return value.replaceAll(NON_ALPHANUMERIC_PATTERN, "").toUpperCase();
}

/**
 * The code as the server shows it, `XXXX-XXXX`. This is display formatting for
 * a partial or mistyped value (while typing, or showing a code on screen), so
 * it is deliberately forgiving: characters outside the alphabet are dropped
 * and anything past eight is cut. It does not validate — completeness is
 * `isCompleteQuickConnectCode`, and building or parsing a link requires it.
 */
export function formatQuickConnectCode(value: string): string {
	const symbols = compactCode(value)
		.split("")
		.filter((symbol) => QUICK_CONNECT_ALPHABET.has(symbol))
		.slice(0, QUICK_CONNECT_CODE_LENGTH)
		.join("");

	if (symbols.length <= QUICK_CONNECT_GROUP_LENGTH) return symbols;

	return `${symbols.slice(0, QUICK_CONNECT_GROUP_LENGTH)}-${symbols.slice(QUICK_CONNECT_GROUP_LENGTH)}`;
}

/** True when the value is exactly one code: eight characters from the alphabet, with optional separators such as whitespace or hyphens. */
export function isCompleteQuickConnectCode(value: string): boolean {
	const symbols = compactCode(value).split("");

	return symbols.length === QUICK_CONNECT_CODE_LENGTH && symbols.every((symbol) => QUICK_CONNECT_ALPHABET.has(symbol));
}

/** Trims the URL parser's own padding set — C0 controls and space — from both ends. */
function trimPadding(value: string): string {
	let start = 0;
	let end = value.length;
	while (start < end && value.charCodeAt(start) <= 0x20) start += 1;
	while (end > start && value.charCodeAt(end - 1) <= 0x20) end -= 1;

	return value.slice(start, end);
}

/**
 * The origin a built link sits on: an http(s) address and nothing else, with
 * the same rules the parser enforces, so every link the builder produces parses
 * back. Padding is trimmed and trailing slashes collapse, like a base URL.
 */
function quickConnectOrigin(origin: string): string {
	const refuse = (): never => {
		throw new ReelVaultValidationError([
			{
				path: "origin",
				message: "A quick connect origin must be an http(s) origin without a path, query, fragment or credentials",
				value: origin,
			},
		]);
	};

	if (typeof origin !== "string") refuse();
	const trimmed = trimPadding(origin);
	if (trimmed.includes("\\")) refuse();
	const withoutTrailingSlashes = trimmed.replace(TRAILING_SLASH_PATTERN, "");
	if (!(SERVER_LINK_PATTERN.test(withoutTrailingSlashes) && URL.canParse(withoutTrailingSlashes))) refuse();

	const url = new URL(withoutTrailingSlashes);
	if (!(HTTP_PROTOCOLS.has(url.protocol) && isServerOrigin(url))) refuse();

	return url.origin;
}

/** The encoded `server` fragment parameter, validated to be an origin so the link parses back. */
function encodedServerParam(server: string | undefined): string {
	if (!server) return "";

	const origin = serverOrigin(server);
	if (origin === undefined) {
		throw new ReelVaultValidationError([
			{
				path: "server",
				message: "A quick connect server must be an http(s) origin without a path, query, fragment or credentials",
				value: server,
			},
		]);
	}

	return `&server=${encodeURIComponent(origin)}`;
}

/**
 * The link a QR code encodes: `<origin>/quick-connect#code=XXXX-XXXX` to authorize a TV's code, or
 * `#redeem=XXXX-XXXX` to redeem one. The origin and an optional server must be http(s) origins; a link
 * that is not complete or names anything else refuses with `ReelVaultValidationError`.
 */
export function buildQuickConnectUrl(origin: string, payload: QuickConnectPayload): string {
	const base = quickConnectOrigin(origin);
	const url = `${base}/${QUICK_CONNECT_PATH}`;
	const rawPayload: unknown = payload;
	if (rawPayload === null || typeof rawPayload !== "object") {
		throw new ReelVaultValidationError(
			[{ path: "payload", message: "A quick connect payload must be an object with a kind and code", value: rawPayload }],
			{ url },
		);
	}
	const rawCode: unknown = payload.code;
	if (typeof rawCode !== "string" || !isCompleteQuickConnectCode(rawCode)) {
		throw new ReelVaultValidationError(
			[
				{
					path: "code",
					message: `A quick connect code has ${QUICK_CONNECT_CODE_LENGTH} characters from the quick-connect alphabet`,
					value: rawCode,
				},
			],
			{ url },
		);
	}
	const rawKind: unknown = payload.kind;
	if (rawKind !== "pair" && rawKind !== "redeem") {
		throw new ReelVaultValidationError([{ path: "kind", message: 'A quick connect kind must be "pair" or "redeem"', value: rawKind }], {
			url,
		});
	}

	const param = payload.kind === "pair" ? "code" : "redeem";
	const server = encodedServerParam(payload.server);

	return `${base}/${QUICK_CONNECT_PATH}#${param}=${formatQuickConnectCode(payload.code)}${server}`;
}

/** True only for an address that is nothing but an origin: no path, query, fragment or user info. */
function isServerOrigin(url: URL): boolean {
	return url.pathname === "/" && url.search === "" && url.hash === "" && url.username === "" && url.password === "";
}

/** The origin a `server` parameter names. Only an http or https address that is nothing but an origin qualifies. */
function serverOrigin(value: string): string | undefined {
	if (!(SERVER_LINK_PATTERN.test(value) && URL.canParse(value))) return undefined;

	const url = new URL(value);

	return isServerOrigin(url) ? url.origin : undefined;
}

/** The code parameters of one set of URL parameters, each as its kind and value. */
function readCodeParams(params: URLSearchParams): Array<[QuickConnectKind, string]> {
	const found: Array<[QuickConnectKind, string]> = [];
	for (const [name, value] of params) {
		const kind = CODE_PARAM_KINDS.get(name);
		if (kind) found.push([kind, value]);
	}

	return found;
}

/**
 * The parameters a link is read from. A code in the fragment makes the fragment the only source, so a code or a server
 * in the query is refused. Without a fragment code the older query is read, and a server in the fragment is refused.
 */
function linkParams(url: URL): URLSearchParams | undefined {
	const fragment = new URLSearchParams(url.hash.slice(1));
	const query = url.searchParams;

	if (readCodeParams(fragment).length > 0) {
		return readCodeParams(query).length > 0 || query.has(SERVER_PARAM) ? undefined : fragment;
	}

	return fragment.has(SERVER_PARAM) ? undefined : query;
}

function parseBareCode(text: string, kind: QuickConnectKind | undefined): QuickConnectPayload | null {
	if (kind === undefined || !isCompleteQuickConnectCode(text)) return null;

	return { kind, code: formatQuickConnectCode(text) };
}

function parseQuickConnectLink(url: URL): QuickConnectPayload | null {
	if (!(HTTP_PROTOCOLS.has(url.protocol) && QUICK_CONNECT_PATHS.has(url.pathname))) return null;

	const params = linkParams(url);
	if (params === undefined) return null;

	const codes = readCodeParams(params);
	const only = codes[0];
	if (codes.length !== 1 || only === undefined) return null;

	const [kind, value] = only;
	if (!isCompleteQuickConnectCode(value)) return null;

	const code = formatQuickConnectCode(value);
	const servers = params.getAll(SERVER_PARAM);
	if (servers.length > 1) return null;

	const [rawServer] = servers;
	if (rawServer === undefined) return { kind, code };

	const server = serverOrigin(rawServer);

	return server === undefined ? null : { kind, code, server };
}

/**
 * Reads what a scanner or a pasted field holds: a quick connect link, or a bare code. A link keeps the kind its code
 * parameter names. A bare code has no kind of its own, so the caller passes the kind it is typed as. Returns null for
 * anything else.
 */
export function parseQuickConnectPayload(text: string, kind?: QuickConnectKind): QuickConnectPayload | null {
	if (typeof text !== "string") return null;
	const trimmed = text.trim();
	if (!LINK_MARKER_PATTERN.test(trimmed)) return parseBareCode(trimmed, kind);
	if (!URL.canParse(trimmed)) return null;

	return parseQuickConnectLink(new URL(trimmed));
}
