import { createApiSupabaseClient } from "@/lib/supabase/server";
import { errorResponse } from "@/lib/errors";

export async function requireApiUser(request: Request) {
  const supabase = await createApiSupabaseClient(request);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { supabase, user: null, unauthorized: errorResponse("NOT_SIGNED_IN") };
  }

  return { supabase, user, unauthorized: null };
}
