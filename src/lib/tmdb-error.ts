export type TmdbErrorCode =
  | "missing_key"
  | "rejected"
  | "not_found"
  | "upstream"
  | "rate_limited"
  | "timeout"
  | "keychain";

export class TmdbError extends Error {
  constructor(public readonly code: TmdbErrorCode) {
    super(code);
    this.name = "TmdbError";
  }
}
