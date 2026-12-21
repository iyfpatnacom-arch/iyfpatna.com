import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import mongoose from "mongoose";
import { seedCatalog } from "../lib/db/seedData.js";

/**
 * Plants the programs and courses, and touches nothing else.
 *
 * `npm run seed` does this too, but also makes Janmashtami the current
 * festival and inserts placeholder kirtan tracks — neither of which belongs on
 * a live site today. This is the narrow version, for the case the courses
 * collection is empty and the register is therefore rejecting every signup.
 */
seedCatalog()
  .then(async () => {
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch((err) => {
    console.error("[seed:catalog] failed", err);
    process.exit(1);
  });
