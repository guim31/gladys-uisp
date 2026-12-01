// -----------------------------------------------------------------------------
// Errors of the UISP API, sorted by what the user can do about them.
//
// Every message is in English and free of secrets and addresses: it may reach
// the logs and, translated by kind, the Configuration screen.
// -----------------------------------------------------------------------------

/** Kinds of failure, each with its own user-facing explanation (src/i18n.js). */
export const ERROR_KINDS = {
  /** The API token is wrong, revoked or expired (HTTP 401). */
  AUTH: 'auth',
  /** The token may not do this: a read-only token asked to restart (HTTP 403). */
  FORBIDDEN: 'forbidden',
  /** The address does not answer like a UISP server (no /nms/api/v2.1). */
  NOT_UISP: 'not_uisp',
  /** UISP no longer knows the device (HTTP 404 on a device). */
  NOT_FOUND: 'not_found',
  /** Any other refusal. */
  REFUSED: 'refused',
};

export class UispApiError extends Error {
  /**
   * @param {string} message
   * @param {{ kind?: string, status?: number|null, detail?: string }} [details]
   */
  constructor(message, { kind = ERROR_KINDS.REFUSED, status = null, detail } = {}) {
    super(message);
    this.name = 'UispApiError';
    this.kind = kind;
    this.status = status;
    // Shown to the user in the "unexpected answer (...)" reason.
    this.detail = detail ?? message;
  }
}
