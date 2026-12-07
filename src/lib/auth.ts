import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/utils";

export function normalizeGmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)) {
    return null;
  }
  return email;
}

export function normalizeIndianPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }
  return digits;
}

async function checkRateLimit(key: string, maxRequests = 20, windowMs = 15 * 60 * 1000) {
  const now = new Date();
  const existing = await prisma.loginRateLimit.findUnique({ where: { key } });

  if (!existing || existing.resetAt <= now) {
    await prisma.loginRateLimit.upsert({
      where: { key },
      update: { count: 1, resetAt: new Date(now.getTime() + windowMs) },
      create: { key, count: 1, resetAt: new Date(now.getTime() + windowMs) },
    });
    return true;
  }

  if (existing.count >= maxRequests) {
    return false;
  }

  await prisma.loginRateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  return true;
}

function getClientIp(req: { headers?: Record<string, string | string[] | undefined> } | undefined): string {
  const fwd = req?.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  if (Array.isArray(fwd) && fwd.length > 0) {
    return fwd[0].trim();
  }
  const realIp = req?.headers?.["x-real-ip"];
  if (typeof realIp === "string" && realIp.length > 0) {
    return realIp.trim();
  }
  return "unknown";
}

const providers: NextAuthOptions["providers"] = [];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

providers.push(
  CredentialsProvider({
    id: "student-login",
    name: "Student Login",
    credentials: {
      name: { label: "Full Name", type: "text" },
      email: { label: "Gmail Address", type: "email" },
      collegeName: { label: "College Name", type: "text" },
      phone: { label: "Phone Number", type: "tel" },
    },
    async authorize(credentials, req) {
      const name = (credentials?.name || "").trim();
      const rawEmail = credentials?.email || "";
      const collegeName = (credentials?.collegeName || "").trim();
      const rawPhone = credentials?.phone || "";

      if (name.length < 2 || name.length > 80) {
        throw new Error("Please enter your full name (at least 2 characters).");
      }

      const email = normalizeGmail(rawEmail);
      if (!email) {
        throw new Error("Please enter a valid @gmail.com address.");
      }

      if (collegeName.length < 2 || collegeName.length > 140) {
        throw new Error("Please enter your college name (at least 2 characters).");
      }

      const phone = normalizeIndianPhone(rawPhone);
      if (!phone) {
        throw new Error("Please enter a valid 10-digit Indian mobile number.");
      }

      const ip = getClientIp(req);
      const [ipAllowed, emailAllowed] = await Promise.all([
        checkRateLimit(`ip:${ip}`, 25, 15 * 60 * 1000),
        checkRateLimit(`email:${email}`, 15, 15 * 60 * 1000),
      ]);

      if (!ipAllowed || !emailAllowed) {
        throw new Error("Too many login attempts. Please try again in a few minutes.");
      }

      const role = isAdminEmail(email) ? "ADMIN" : "STUDENT";
      const existing = await prisma.user.findUnique({ where: { email } });

      if (existing) {
        const updated = await prisma.user.update({
          where: { id: existing.id },
          data: {
            name,
            collegeName,
            phone,
            role: existing.role === "ADMIN" ? "ADMIN" : role,
            emailVerified: existing.emailVerified ?? new Date(),
            lastActiveAt: new Date(),
          },
        });
        return {
          id: updated.id,
          email: updated.email,
          name: updated.name,
          image: updated.image,
          role: updated.role,
          collegeName: updated.collegeName,
          phone: updated.phone,
        };
      }

      const created = await prisma.user.create({
        data: {
          email,
          name,
          collegeName,
          phone,
          role,
          emailVerified: new Date(),
          lastActiveAt: new Date(),
        },
      });

      return {
        id: created.id,
        email: created.email,
        name: created.name,
        image: created.image,
        role: created.role,
        collegeName: created.collegeName,
        phone: created.phone,
      };
    },
  }),
  CredentialsProvider({
    id: "admin-passcode",
    name: "Admin Login",
    credentials: {
      email: { label: "Admin Email", type: "email" },
      passcode: { label: "Admin Passcode", type: "password" },
    },
    async authorize(credentials, req) {
      const email = credentials?.email?.trim().toLowerCase();
      const passcode = credentials?.passcode?.trim();
      const expectedPasscode = process.env.ADMIN_PASSCODE;

      const ip = getClientIp(req);
      const ipAllowed = await checkRateLimit(`admin-ip:${ip}`, 15, 15 * 60 * 1000);
      if (!ipAllowed) {
        throw new Error("Too many admin login attempts. Please wait a few minutes.");
      }

      if (!email || !passcode) {
        throw new Error("Email and passcode are required.");
      }
      if (!isAdminEmail(email)) {
        throw new Error("Unauthorized email address.");
      }
      if (!expectedPasscode || passcode !== expectedPasscode) {
        throw new Error("Invalid admin passcode.");
      }

      const user = await prisma.user.upsert({
        where: { email },
        update: { role: "ADMIN", lastActiveAt: new Date() },
        create: {
          email,
          name: "Korlance Admin",
          collegeName: "Korlance",
          phone: "",
          role: "ADMIN",
          emailVerified: new Date(),
          lastActiveAt: new Date(),
        },
      });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        role: user.role,
        collegeName: user.collegeName,
        phone: user.phone,
      };
    },
  })
);

const isProd = process.env.NODE_ENV === "production";

export const authOptions: NextAuthOptions = {
  providers,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  useSecureCookies: isProd,
  cookies: {
    sessionToken: {
      name: isProd ? "__Secure-next-auth.session-token" : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProd,
      },
    },
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google" && user.email) {
        const email = user.email.trim().toLowerCase();
        const role = isAdminEmail(email) ? "ADMIN" : "STUDENT";
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
          await prisma.user.update({
            where: { id: existing.id },
            data: {
              name: existing.name || user.name || email.split("@")[0],
              image: existing.image || user.image || null,
              role: existing.role === "ADMIN" ? "ADMIN" : role,
              emailVerified: existing.emailVerified ?? new Date(),
              lastActiveAt: new Date(),
            },
          });
        } else {
          await prisma.user.create({
            data: {
              email,
              name: user.name || email.split("@")[0],
              image: user.image || null,
              collegeName: "",
              phone: "",
              role,
              emailVerified: new Date(),
              lastActiveAt: new Date(),
            },
          });
        }
      }
      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: user.email.toLowerCase() },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.role = isAdminEmail(dbUser.email) ? "ADMIN" : dbUser.role;
          token.collegeName = dbUser.collegeName;
          token.phone = dbUser.phone;
          token.name = dbUser.name;
          token.picture = dbUser.image ?? undefined;
        }
      }

      if (trigger === "update" && session) {
        if (typeof session.name === "string") token.name = session.name;
        if (typeof session.collegeName === "string") token.collegeName = session.collegeName;
        if (typeof session.phone === "string") token.phone = session.phone;
        if (typeof session.image === "string") token.picture = session.image;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        session.user.role = (token.role as string) || "STUDENT";
        session.user.collegeName = (token.collegeName as string) || "";
        session.user.phone = (token.phone as string) || "";
        session.user.name = (token.name as string) || session.user.name || "";
        session.user.image = (token.picture as string | undefined) ?? session.user.image;
      }
      return session;
    },
  },
};
