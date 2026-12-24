import type { AdminUser } from "@lead-capture/shared";

declare global {
  namespace Express {
    interface Request {
      admin?: AdminUser;
    }
  }
}

export {};
