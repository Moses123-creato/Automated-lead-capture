import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z
    .email({ error: "Enter a valid email address." })
    .max(254, { error: "Email address is too long." }),
  password: z
    .string({ error: "Password is required." })
    .min(1, { error: "Password is required." })
    .max(200, { error: "Password is too long." }),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const leadScoreSchema = z.enum(["hot", "warm", "cold"]);

export type LeadScore = z.infer<typeof leadScoreSchema>;

export interface AdminUser {
  id: string;
  email: string;
}
