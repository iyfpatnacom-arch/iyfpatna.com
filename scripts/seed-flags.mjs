import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import mongoose from "mongoose";
import { seedFlags } from "../lib/db/seedData.js";

/**
 * Plants any newly declared feature flag, and touches nothing else.
 *
 * `npm run seed` does this too, along with programs, courses, festivals,
 * gallery items and quiz questions. Every one of those is `$setOnInsert`, so a
 * full run cannot overwrite live content — but it can resurrect a row somebody
 * deliberately deleted, which is not a thing to risk on a production database
 * when all that is needed is one boolean. This is the narrow version.
 */
seedFlags()
  .then(async () => {
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch((err) => {
    console.error("[seed:flags] failed", err);
    process.exit(1);
  });
