import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      image?: string | null;
      role: string;
      collegeName: string;
      phone: string;
    };
  }

  interface User {
    id: string;
    role: string;
    collegeName: string;
    phone: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
    collegeName?: string;
    phone?: string;
  }
}
