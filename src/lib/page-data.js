import { connectDb } from "@/lib/db";
export async function withDb(operation, fallback) { try { await connectDb(); return await operation(); } catch (error) { return { ...fallback, dbError: error.message }; } }
