import type { Session } from "@aimdle-draw/auth";
import type { Database } from "@aimdle-draw/db";

export type Context = {
  session: Session | null;
  db: Database;
};
