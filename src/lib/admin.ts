import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/utils";

export async function requireAdminSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return null;
  }
  if (session.user.role !== "ADMIN" && !isAdminEmail(session.user.email)) {
    return null;
  }
  return session;
}
