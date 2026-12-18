import { handle } from "@/lib/http";
import { statistikMonitoring } from "@/lib/services/monitoring";
export const dynamic = "force-dynamic";
export async function GET() { return handle((actor) => statistikMonitoring(actor)); }
