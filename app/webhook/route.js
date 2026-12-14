import { handle } from "../../handler.js";
export const runtime = "nodejs";
export async function POST(request) {
  return handle(request);
}
