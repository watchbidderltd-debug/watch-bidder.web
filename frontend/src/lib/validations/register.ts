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

export const dealerCredentialsSchema = z
  .object({
    businessName: z.string().min(2, 'Business name must be at least 2 characters'),
    email: z.string().email('Please enter a valid email address'),
    phone: z
      .string()
      .min(1, 'Phone number is required')
      .refine((val) => isValidPhoneNumber(val, 'GB'), {
        message: 'Please enter a valid UK number (e.g. 07123 456789)',
      }),
  });

export const dealerAddressSchema = z.object({
  businessName: z.string().min(2, 'Business name must be at least 2 characters'),
  businessAddress: z.string().min(1, 'Business address is required'),
  addressPlaceId: z.string().min(1, 'Please select an address from the suggestions'),
  addressLatitude: z.string().min(1, 'Please select an address from the suggestions'),
  addressLongitude: z.string().min(1, 'Please select an address from the suggestions'),
  city: z.string().min(1, 'City is required'),
});

export type AboutYouValues = z.infer<typeof aboutYouSchema>;
export type PasswordValues = z.infer<typeof passwordSchema>;
export type DealerCredentialsValues = z.infer<typeof dealerCredentialsSchema>;
export type DealerAddressValues = z.infer<typeof dealerAddressSchema>;
