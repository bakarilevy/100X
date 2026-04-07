import { ENV } from "./env.js";
import Redis from "ioredis";

export const redis = new Redis(ENV.REDIS_URL);