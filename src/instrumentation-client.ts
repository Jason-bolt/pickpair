import { initBotId } from "botid/client/core";

// Only on Vercel deployments; there is no BotID edge locally (DECISIONS.md).
if (process.env.NEXT_PUBLIC_VERCEL_ENV) {
  initBotId({
    protect: [
      { path: "/api/auth/sign-up/email", method: "POST" },
      { path: "/api/auth/sign-in/email", method: "POST" },
    ],
  });
}
