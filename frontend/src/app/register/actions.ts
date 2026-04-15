"use server";

import { auth } from "@/lib/auth";
import { APIError } from "better-auth/api";
import pool from "@/lib/db";

export async function checkEmailAvailability(
  email: string,
): Promise<{ available: boolean }> {
  const { rows } = await pool.query(
    'SELECT id FROM "user" WHERE email = $1 LIMIT 1',
    [email.toLowerCase().trim()],
  );
  return { available: rows.length === 0 };
}

export async function registerUser(data: {
  email: string;
  password: string;
  name: string;
  role: "seller" | "dealer";
  phone: string;
  postalCode?: string;
  postalArea?: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  try {
    await auth.api.signUpEmail({
      body: {
        email: data.email,
        password: data.password,
        name: data.name,
        phone: data.phone,
        postalCode: data.postalCode ?? "",
        postalArea: data.postalArea ?? "",
      },
    });

    // Set role server-side — admin plugin blocks role from being set during sign-up
    await pool.query('UPDATE "user" SET role = $1 WHERE email = $2', [
      data.role,
      data.email.toLowerCase().trim(),
    ]);

    return { success: true };
  } catch (err) {
    if (err instanceof APIError) {
      // Map common Better Auth error codes to readable messages
      if (err.body?.code === "USER_ALREADY_EXISTS") {
        return {
          success: false,
          error: "This email is already registered. Please sign in instead.",
        };
      }
      return {
        success: false,
        error: err.body?.message ?? "Registration failed. Please try again.",
      };
    }
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
