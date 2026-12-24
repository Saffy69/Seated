import { NextResponse } from "next/server";
import { getCacheStats } from "@/lib/clothsy";

export async function GET() {
  return NextResponse.json(getCacheStats(), {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
