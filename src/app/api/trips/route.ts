import { NextRequest } from "next/server";
import { requireAuth, parseJsonBody } from "@/lib/authGuard";
import {
  createTripSchema,
  listTripsQuerySchema,
} from "@/lib/validation/tripSchemas";
import { createTrip, listUserTrips } from "@/lib/services/tripService";
import { jsonSuccess, handleApiError } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/trips
 * Lists trips belonging strictly to the authenticated user.
 */
export async function GET(req: NextRequest) {
  try {
    const { user } = await requireAuth(req);

    const searchParams = req.nextUrl.searchParams;
    const rawQuery = {
      status: searchParams.get("status") || undefined,
      search: searchParams.get("search") || undefined,
      sortBy: searchParams.get("sortBy") || undefined,
      order: searchParams.get("order") || undefined,
    };

    const validatedQuery = listTripsQuerySchema.parse(rawQuery);
    const trips = await listUserTrips(user.id, validatedQuery);

    return jsonSuccess(
      {
        trips,
        count: trips.length,
      },
      200,
      {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * POST /api/trips
 * Creates a new trip owned by the authenticated user.
 */
export async function POST(req: NextRequest) {
  try {
    const { user } = await requireAuth(req);

    const body = await parseJsonBody(req);
    const validatedData = createTripSchema.parse(body);

    const trip = await createTrip(user.id, validatedData);

    return jsonSuccess(
      {
        trip,
        message: "Trip created successfully",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
