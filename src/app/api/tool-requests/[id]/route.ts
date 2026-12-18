import { NextRequest } from "next/server";
import { handle, bodyJson } from "@/lib/http";
import { putuskanPermintaanAlat } from "@/lib/services/tool-requests";
export const dynamic = "force-dynamic";
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await bodyJson(req);
  return handle((actor) => putuskanPermintaanAlat(actor, Number(id), body as never));
}
