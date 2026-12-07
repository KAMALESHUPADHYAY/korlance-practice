import crypto from "node:crypto";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/utils";

export function hashOtpCode(email: string, code: string): string {
  const secret = process.env.NEXTAUTH_SECRET || "korlance-dev-otp-secret";
  return crypto
    .createHmac("sha256", secret)
    .update(`${email.trim().toLowerCase()}:${code.trim()}`)
    .digest("hex");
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
    id: "email-otp",
    name: "Gmail OTP",
    credentials: {
      email: { label: "Gmail", type: "email" },
      otp: { label: "OTP", type: "text" },
      name: { label: "Full Name", type: "text" },
      collegeName: { label: "College Name", type: "text" },
    },
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const otp = credentials?.otp?.trim();
      const name = credentials?.name?.trim();
      const collegeName = credentials?.collegeName?.trim();

      if (!email || !otp) {
        throw new Error("Email and OTP are required.");
      }

      const token = await prisma.otpToken.findFirst({
        where: {
          email,
          used: false,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!token) {
        throw new Error("OTP expired or not found. Please request a new code.");
      }

      if (token.attempts >= 5) {
        throw new Error("Too many invalid OTP attempts. Please request a new code.");
      }

      const expectedHash = hashOtpCode(email, otp);
      if (token.codeHash !== expectedHash) {
        await prisma.otpToken.update({
          where: { id: token.id },
          data: { attempts: { increment: 1 } },
        });
        throw new Error("Invalid verification code.");
      }

      await prisma.otpToken.update({
        where: { id: token.id },
        data: { used: true },
      });

      const role = isAdminEmail(email) ? "ADMIN" : "STUDENT";
      const existing = await prisma.user.findUnique({ where: { email } });

      if (existing) {
        const updated = await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: name || existing.name,
            collegeName: collegeName || existing.collegeName,
            role,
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
        };
      }

      const created = await prisma.user.create({
        data: {
          email,
          name: name || email.split("@")[0],
          collegeName: collegeName || "",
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
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const passcode = credentials?.passcode?.trim();
      const expectedPasscode = process.env.ADMIN_PASSCODE;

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
          name: "Kamalesh Upadhyay",
          collegeName: "Korlance",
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
      };
    },
  })
);

export const authOptions: NextAuthOptions = {
  providers,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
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
              role,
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
          token.name = dbUser.name;
          token.picture = dbUser.image ?? undefined;
        }
      }

      if (trigger === "update" && session) {
        if (typeof session.name === "string") token.name = session.name;
        if (typeof session.collegeName === "string") token.collegeName = session.collegeName;
        if (typeof session.image === "string") token.picture = session.image;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        session.user.role = (token.role as string) || "STUDENT";
        session.user.collegeName = (token.collegeName as string) || "";
        session.user.name = (token.name as string) || session.user.name || "";
        session.user.image = (token.picture as string | undefined) ?? session.user.image;
      }
      return session;
    },
  },
};
