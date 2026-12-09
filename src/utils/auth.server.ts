import { betterAuth } from "better-auth";

if (process.env.NODE_ENV === "production" && (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32)) {
  throw new Error("DATABASE_URL and a BETTER_AUTH_SECRET of at least 32 characters are required in production");
}


import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "./db.server";

// Vercel automatically provides these env vars:
// VERCEL_PROJECT_PRODUCTION_URL — stable production URL (never changes between deploys)
// VERCEL_URL — current deployment URL (unique per deploy)
// BETTER_AUTH_URL — manually set fallback

const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.BETTER_AUTH_URL || null;

const deploymentUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : null;

const baseURL = productionUrl || deploymentUrl || "http://localhost:3000";

const trustedOrigins = [
  "http://localhost:3000",
  ...(productionUrl ? [productionUrl] : []),
  ...(deploymentUrl ? [deploymentUrl] : []),
  ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
].filter((v, i, a) => a.indexOf(v) === i); // deduplicate

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL,
  trustedOrigins,
  rateLimit: {
    enabled: true,
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    sendResetPassword: async ({ user, url }) => {
      const { sendPasswordResetEmail } = await import("./email");
      await sendPasswordResetEmail({
        toEmail: user.email,
        userName: user.name,
        resetUrl: url,
      });
    },
  },
  socialProviders:
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
});
