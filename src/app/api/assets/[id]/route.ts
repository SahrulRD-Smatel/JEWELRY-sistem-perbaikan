import { NextRequest } from "next/server";
import { handle, bodyJson } from "@/lib/http";
import { ubahAset, hapusAset } from "@/lib/services/master";
export const dynamic = "force-dynamic";
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await bodyJson(req);
  return handle((actor) => ubahAset(actor, Number(id), body as never));
}
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return handle((actor) => hapusAset(actor, Number(id)));
}
