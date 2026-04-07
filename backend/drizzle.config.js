import { ENV } from "./src/utils/env";
import "dotenv/config";
import { defineConfig } from "drizzle-kit";


if (!ENV.DATABASE_URL) {
    throw new Error("Error setting up drizzle: Database url is not set in the .env file");
}

export default defineConfig({
    schema: "./src/models/schema.js", // Schema file path
    out: "./drizzle", // Migrations folder
    dialect: "postgresql",
    dbCredentials: {
        url: ENV.DATABASE_URL,
    }
})