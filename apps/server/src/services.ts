import { createAuth } from "@aimdle-gtp-giveaway-app/auth";
import { createDb } from "@aimdle-gtp-giveaway-app/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
