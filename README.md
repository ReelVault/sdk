<div align="center">

<img src=".github/assets/banner.png" alt="@reelvault/sdk" width="1200">

# @reelvault/sdk

### Build apps and plugins for ReelVault, with full TypeScript types.

[![Quick start](https://img.shields.io/badge/⚡_Quick_start-00E676?style=for-the-badge)](#install)
[![API docs](https://img.shields.io/badge/📖_API_docs-00E676?style=for-the-badge)](https://reelvault.org/sdk/)

[![npm](https://img.shields.io/npm/v/%40reelvault%2Fsdk?color=00E676)](https://www.npmjs.com/package/@reelvault/sdk)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

</div>

This is a library for developers. To just watch your movies, you want [ReelVault](https://github.com/ReelVault/reelvault#install) instead.

Use it to **call a ReelVault server** from your own app or script, or to **write a plugin** that runs inside it. The server and its clients share the same schemas, so your types match what the server sends.

## Install

```bash
bun add @reelvault/sdk
# or
npm install @reelvault/sdk
```

Requires Bun 1.4.3 or newer, or Node.js 20 or newer.

## Server compatibility

An SDK release speaks exactly one server contract: the package's major.minor
is the `apiContractVersion` it supports (`@reelvault/sdk` X.Y.Z against
contract X.Y.0, exported as `API_CONTRACT_VERSION`). Upgrade the server and
every client that embeds this SDK together.
An older client keeps working against a newer server by keeping its older
SDK release — compatibility between releases is the server's job (its
legacy routes answer old clients), never a reason for this SDK's client to
call an old route or for a current-contract field to be optional.

Where a client needs to know what it is talking to:

| Question                                     | Read it from                                                                                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which contract does it speak?                | `apiContractVersion` of `GET /server` (`ServerInfo`); `GET /health` reports the oldest contract the server still answers through its compat layer |
| Which oldest API contract is still answered? | `minWebVersion` of `GET /server` (the same value as `apiContractVersion` of `GET /health`)                                                        |
| Which optional features exist?               | `ServerCapabilities` (every flag always answered; `false` means off)                                                                              |

Fields that belong to the current contract are **required** — nullable where
a value can genuinely be absent (`null` when unknown), never merely missing.
A response that omits one comes from a mismatched pair; update the stale
side instead of coding around the gap. LAN discovery is the one place a
client meets arbitrary servers: the reply is the minimal `{ id, address }`,
anything else it announces is informational, and the decision happens after
connecting, from `apiContractVersion` above.

## Usage

### API client

```ts
import { ReelVaultClient } from "@reelvault/sdk/client";

const api = new ReelVaultClient({ baseUrl: "http://localhost:3030" });

await api.auth.login({ email: "me@example.com", password: "…" });
const titles = await api.metadata.list({ limit: 20 });
```

#### How requests authenticate

The URL builders (`apiUrl` and the methods built on it, such as
`events.getWebSocketUrl()`, `downloads.getFileUrl()`, `images.getUrl()`,
`libraries.getLibraryIconUrl()` and the playback-session playlist/segment URLs)
return a plain URL — credentials are never embedded in it, so whoever opens
the URL must bring them:

| Mode           | What authenticates the request                                                                                                                                                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cookie session | A same-origin browser sends the session cookie itself; a cross-origin browser fetch needs `credentials: "include"` on the client, and a native or cross-origin caller opening a builder URL must attach the `Cookie` header itself. A browser WebSocket can set no headers, so it relies on the same-origin cookie. |
| Bearer token   | The client's transport adds the `Authorization` header to requests it sends itself. A caller that opens a builder URL itself (a player, an `<img>`, a native socket) must attach `Authorization` manually — it cannot ride in the URL.                                                                              |
| Cast links     | The exception: `playbackSessions.getCastPlaylistUrl()` / `getCastSegmentUrl()` carry the cast link in the path, and the link itself is the credential — no cookie or header is needed.                                                                                                                              |

### Shared types

```ts
import type { MovieDetail, RealtimeEventMap } from "@reelvault/sdk/common";
```

### Realtime

```ts
const wsUrl = api.events.getWebSocketUrl();
```

The SDK always negotiates the compact envelope, so frames carry only `data` and `timestamp`. Read `data`/`timestamp`.

### Plugin

```ts
import { definePlugin } from "@reelvault/sdk/plugin";

export default definePlugin({
	async setup(host) {
		host.logger.info("plugin ready");
	},
});
```

A plugin lists the host features it uses in its `plugin.json` manifest. See the [plugin guide](https://reelvault.org/plugins/getting-started).

## What's inside

|                               |                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 🌐 **A typed API client**     | `ReelVaultClient` covers the whole API, with autocomplete and fully typed responses.                              |
| 📐 **Shared contracts**       | One set of schemas on both sides. Change a shape once and server and clients see the same change.                 |
| 🧩 **Plugin building blocks** | `definePlugin`, the host API and manifest types have everything you need to add features inside the server.       |
| 🎨 **A UI kit for plugins**   | Add a page, dialog or tab to the admin panel with custom elements, or describe it with a schema the host renders. |
| 🧪 **An in-memory test host** | `PluginTestHost` lets you unit-test a plugin without starting a server.                                           |
| 📦 **ESM and CommonJS**       | Every entry point ships in both formats, with full TypeScript declarations.                                       |

## Entry points

| Import                         | What you get                                                      |
| ------------------------------ | ----------------------------------------------------------------- |
| `@reelvault/sdk`               | Shared contracts and error codes — no client                      |
| `@reelvault/sdk/client`        | `ReelVaultClient` and its resource clients                        |
| `@reelvault/sdk/common`        | Request and response schemas, with their types                    |
| `@reelvault/sdk/common/fields` | Pure field helpers only (browser-safe, no common barrel)          |
| `@reelvault/sdk/common/images` | Image width/height/quality constants only (tree-shakeable)        |
| `@reelvault/sdk/plugin`        | `definePlugin`, `PluginHost` and the plugin contracts             |
| `@reelvault/sdk/ui`            | Plugin UI kit (browser-only): custom elements and schema builders |
| `@reelvault/sdk/ui/schema`     | Schema builders only (tree-shakeable, import-safe anywhere)       |
| `@reelvault/sdk/testing`       | `PluginTestHost`, an in-memory host for unit tests                |

Every module under an entry point is also importable on its own, for example `@reelvault/sdk/common/discovery` or
`@reelvault/sdk/client/core/errors`. Entry points remain the stable surface; a deep import loads one module
instead of its whole barrel.

## Development

Everything here is for people working on the SDK itself.

### Commands

```bash
bun install
bun run check-types
bun test
bun run build        # writes dist/: ESM, CommonJS and .d.ts files
```

### Linking a local copy

To try a local SDK in your server or website checkout, link this package:

```bash
# in this directory
bun link

# in the consuming project
bun link @reelvault/sdk
```

> **Note:** Plugins don't bundle this package. The server supplies its own copy at runtime and resolves `@reelvault/sdk/*` imports itself. Add the SDK as a `devDependency` — you only need it for types and builds.

### Where things are

| Folder                | What is inside                                                  |
| --------------------- | --------------------------------------------------------------- |
| `client/`             | `ReelVaultClient`; one file per resource in `client/resources/` |
| `common/`             | Schemas and types shared by the server and the clients          |
| `plugin/`             | `definePlugin`, the host API and the manifest                   |
| `ui/`                 | Plugin UI kit and schema builders                               |
| `testing/`            | `PluginTestHost`                                                |
| `generated/`, `dist/` | Generated output, never edited by hand                          |

A new shape starts in `common/`, then the client or plugin API uses it.

## Documentation

- [SDK overview and API reference](https://reelvault.org/sdk/)
- [Plugin guide](https://reelvault.org/plugins/getting-started)

Contributions are welcome — see [CONTRIBUTING.md](https://github.com/ReelVault/.github/blob/main/CONTRIBUTING.md).

## License

GPL-3.0-only. See [LICENSE](LICENSE).
