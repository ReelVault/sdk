/**
 * The current HTTP contract version: the single source of truth every side compares against.
 * A literal, never derived from a package version — a server or client on this contract reports
 * it as `apiContractVersion` of `GET /server`. `GET /health` reports the oldest contract the
 * server still answers instead; that compat floor stays server-owned and is not duplicated here.
 */
export const API_CONTRACT_VERSION = "1.7.0" as const;
