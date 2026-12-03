/** Target doesn't exist or isn't owned by the caller. Always surfaces as 404 (§5). */
export class NotFoundError extends Error {
  constructor() {
    super("Not found");
  }
}

/** A rule violation whose message is safe to show the admin. */
export class UserError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Malformed ids would make Postgres throw; treat them as not found instead. */
export function assertUuid(...ids: string[]) {
  for (const id of ids) if (!UUID.test(id)) throw new NotFoundError();
}
