import mongoose from "mongoose";

const state = globalThis.__mongooseState || { connection: null, promise: null };
globalThis.__mongooseState = state;

export async function connectDb() {
  if (state.connection) return state.connection;
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not configured");
  state.promise ||= mongoose.connect(process.env.MONGODB_URI, { bufferCommands: false });
  state.connection = await state.promise;
  return state.connection;
}
