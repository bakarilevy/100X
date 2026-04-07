import { ENV } from "./env.js";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../models/schema.js";


export const initializeDatabase = async () => {
    try {
        const connectionString = ENV.DATABASE_URL;
        const client = postgres(connectionString, { prepare: false });
        return client
        
    } catch(error) {
        console.log("Error during the database initialization", error);
        throw new Error("Unable to connect to the database");
    }
}

export const databaseORM = async (client) => {
    try {
        const db = drizzle(client, { schema });
        return db
    } catch(error) {
        console.log("Error during creation of the database orm", error);
        throw new Error("Unable to create datbase ORM");
    }
}

export const dbClient = await initializeDatabase();
export const db = await databaseORM(dbClient);