import { toNextJsHandler } from "better-auth/next-js";
import { checkBotId } from "botid/server";
import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth);
export const GET = handler.GET;

// BotID only runs on Vercel; locally (dev or `next start`) there is no BotID edge to verify against (DECISIONS.md).
export async function POST(req: Request) {
  const path = new URL(req.url).pathname;
  if (process.env.VERCEL && (path.endsWith("/sign-up/email") || path.endsWith("/sign-in/email"))) {
    const verdict = await checkBotId();
    if (verdict.isBot) return Response.json({ message: "Access denied" }, { status: 403 });
  }
  return handler.POST(req);
}
