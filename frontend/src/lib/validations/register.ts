import { z } from "zod";
import { isValidPhoneNumber } from "react-phone-number-input";

export const aboutYouSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z
    .string()
    .min(1, "Phone number is required")
    .refine((val) => isValidPhoneNumber(val, "GB"), {
      message: "Please enter a valid UK number (e.g. 07123 456789)",
    }),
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
