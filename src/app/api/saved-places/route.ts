import { NextRequest } from "next/server";
import { handleApiError, jsonSuccess } from "@/lib/apiResponse";
import { parseJsonBody, requireAuth } from "@/lib/authGuard";
import {
  createUserSavedPlace,
  listUserSavedPlaces,
} from "@/lib/services/savedPlaceService";
import { createSavedPlaceSchema } from "@/lib/validation/geoSchemas";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    const savedPlaces = await listUserSavedPlaces(auth.user.id);
    return jsonSuccess({ savedPlaces });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    const body = await parseJsonBody(req);
    const parsed = createSavedPlaceSchema.parse(body);
    const savedPlace = await createUserSavedPlace(auth.user.id, parsed);
    return jsonSuccess({ savedPlace }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
