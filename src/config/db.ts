
import { MongoClient, type Db } from "mongodb";
import { env } from "./env.js";
import process from "node:process";

const client = new MongoClient(env.MONGODB_URI);

let database: Db | undefined;

export const connectDatabase = async (): Promise<void> => {
  try {
    await client.connect();

    database = client.db(env.DB_NAME);

    await database.command({ ping: 1 });

    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    await client.close();
    process.exit(1);
  }
};

export const getDatabase = (): Db => {
  if (!database) {
    throw new Error("Database is not connected");
  }

  return database;
};

export const closeDatabase = async (): Promise<void> => {
  await client.close();
  database = undefined;
  console.log("MongoDB connection closed");
};
