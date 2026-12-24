import { NextRequest, NextResponse } from "next/server";
import { findPlace } from "@/lib/place-lookup";

export const runtime = "nodejs";

/** Geocode zip or city in the US (avoids matching foreign postcodes). */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ error: "Enter a zip or city." }, { status: 400 });
  }

  try {
    const hit = await findPlace("sandlot", { q });
    if (!hit) {
      return NextResponse.json({ error: "Couldn't find that zip or city in the US." }, { status: 404 });
    }
    return NextResponse.json({
      lat: hit.lat,
      lon: hit.lng,
      label: hit.label,
      zip: hit.zip || null,
      city: hit.city || hit.county || null,
      state: hit.state_name || null,
    });
  } catch {
    return NextResponse.json({ error: "Geocoder unavailable." }, { status: 502 });
  }
}
