import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();

  return NextResponse.json({
    hasUser: !!data.user,
    userId: data.user?.id ?? null,
    email: data.user?.email ?? null,
  });
}