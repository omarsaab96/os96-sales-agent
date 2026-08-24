import { NextResponse } from "next/server";
export function ok(data, init) { return NextResponse.json(data, init); }
export function fail(error, status = 500) { console.error(error); return NextResponse.json({ error: error.message || "Unexpected error" }, { status }); }
