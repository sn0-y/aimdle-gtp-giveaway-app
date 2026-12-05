import { createAuth } from "@aimdle-draw/auth";
import { createDb } from "@aimdle-draw/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
