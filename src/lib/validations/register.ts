import { z } from "zod";

export const aboutYouSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  // Accepts UK international format: +44 7XXX XXXXXX (mobile) or +44 XXXX XXXXXX (landline)
  phone: z.string().check(
    z.regex(
      /^\+44\s?\d{2,5}\s?\d{3,4}\s?\d{3,4}$/,
      "Please enter a valid UK number in international format (e.g. +44 7700 900000)"
    )
  ),
});

export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .check(z.regex(/[a-zA-Z]/, "Password must contain at least one letter"))
      .check(z.regex(/[0-9]/, "Password must contain at least one number")),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export type AboutYouValues = z.infer<typeof aboutYouSchema>;
export type PasswordValues = z.infer<typeof passwordSchema>;
