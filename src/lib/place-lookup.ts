// Shared address lookup client. Home: AppEngine shared-client/place-lookup. Do not edit a copy.
// How to use it and what is kept: AppEngine source-of-truth/location-proximity-module.md

const BASE = "https://appengine.unitedundergod.org/api/places";

export type FoundPlace = {
  lat: number;
  lng: number;
  /** One line to show a person: "Vidalia, GA 30474". */
  label: string;
  name: string;
  street: string;
  city: string;
  county: string;
  /** Two letters in the US, else "". */
  state: string;
  state_name: string;
  zip: string;
  kind: "address" | "street" | "zip" | "town" | "place";
  source: string;
};

export type PlaceQuestion = {
  /** A ZIP, "Vidalia, GA", a street address, or a place's name. */
  q: string;
  /** Up to 10. Default 1. */
  limit?: number;
  /** Only towns and cities. */
  towns?: boolean;
  /** Look outside the United States too. */
  anywhere?: boolean;
  /** The address is a business, church or pantry, so the answer may be remembered. Never set it for a home. */
  public?: boolean;
};

/** The lookup could not be done (down, or over its limit). Not the same as "no such place". */
export class PlaceLookupError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "PlaceLookupError";
    this.status = status;
  }
}

async function ask(app: string, path: string, body: unknown): Promise<FoundPlace[]> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-App": app },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new PlaceLookupError(0, "The address lookup did not answer.");
  }
  const data = (await res.json().catch(() => null)) as { places?: FoundPlace[]; error?: string } | null;
  if (!res.ok || !Array.isArray(data?.places)) throw new PlaceLookupError(res.status, data?.error || "The address lookup did not answer.");
  return data.places;
}

/** Places for a question, best first. [] when there is none. Throws PlaceLookupError when it could not be asked. */
export function findPlaces(app: string, question: PlaceQuestion): Promise<FoundPlace[]> {
  return ask(app, "find", question);
}

/** The best match, or null. Throws PlaceLookupError when it could not be asked. */
export async function findPlace(app: string, question: PlaceQuestion): Promise<FoundPlace | null> {
  return (await ask(app, "find", question))[0] ?? null;
}

/** The town at a point, never the street. Null when there is none. Throws PlaceLookupError when it could not be asked. */
export async function townAt(app: string, lat: number, lng: number): Promise<FoundPlace | null> {
  return (await ask(app, "at", { lat, lng }))[0] ?? null;
}
