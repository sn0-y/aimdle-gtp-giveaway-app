import type { Session } from "@aimdle-gtp-giveaway-app/auth";
import type { Database } from "@aimdle-gtp-giveaway-app/db";

export type Context = {
	session: Session | null;
	db: Database;
};
