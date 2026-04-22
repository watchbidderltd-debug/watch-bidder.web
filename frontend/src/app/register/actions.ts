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

export async function registerDealerApplication(
  formData: FormData,
): Promise<{ success: true } | { success: false; error: string }> {
  const fullName = formData.get('fullName') as string;
  const businessName = formData.get('businessName') as string;
  const email = formData.get('email') as string;
  const phone = formData.get('phone') as string;
  const password = formData.get('password') as string;
  const city = formData.get('city') as string;
  const addressFormatted = formData.get('addressFormatted') as string;
  const addressPlaceId = formData.get('addressPlaceId') as string;
  const addressLatitude = Number(formData.get('addressLatitude'));
  const addressLongitude = Number(formData.get('addressLongitude'));
  const files = formData.getAll('documents') as File[];

  try {
    if (!Number.isFinite(addressLatitude) || !Number.isFinite(addressLongitude)) {
      return {
        success: false,
        error: 'Please select an address from the suggestions.',
      };
    }

    // Upload documents to NestJS → S3
    const uploadForm = new FormData();
    for (const file of files) uploadForm.append('documents', file);

    const uploadRes = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/dealer/upload-documents`,
      { method: 'POST', body: uploadForm },
    );

    if (!uploadRes.ok) {
      return { success: false, error: 'Document upload failed. Please try again.' };
    }

    const { urls } = (await uploadRes.json()) as { urls: string[] };

    await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: fullName,
        phone,
        postalCode: '',
        postalArea: city,
      },
    });

    const normalizedEmail = email.toLowerCase().trim();

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE "user"
         SET role = $1,
             "address_formatted" = $2,
             "address_place_id" = $3,
             "postalArea" = $4,
             "postalCode" = $5,
             "address_latitude" = $6,
             "address_longitude" = $7
         WHERE email = $8`,
        [
          'dealer_pending',
          addressFormatted,
          addressPlaceId,
          city,
          '',
          addressLatitude,
          addressLongitude,
          normalizedEmail,
        ],
      );

      await client.query(
        `INSERT INTO dealer_applications (
           user_id, business_name, business_city,
           address_formatted, address_place_id, verification_documents, status
         )
         SELECT id, $1, $2, $3, $4, $5::jsonb, 'pending'
         FROM "user" WHERE email = $6
         ON CONFLICT (user_id) DO UPDATE SET
           business_name = EXCLUDED.business_name,
           business_city = EXCLUDED.business_city,
           address_formatted = EXCLUDED.address_formatted,
           address_place_id = EXCLUDED.address_place_id,
           verification_documents = EXCLUDED.verification_documents,
           status = 'pending',
           submitted_at = now(),
           updated_at = now()`,
        [
          businessName,
          city,
          addressFormatted,
          addressPlaceId,
          JSON.stringify(urls),
          normalizedEmail,
        ],
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { success: true };
  } catch (err) {
    if (err instanceof APIError) {
      if (err.body?.code === 'USER_ALREADY_EXISTS') {
        return {
          success: false,
          error: 'This email is already registered. Please sign in instead.',
        };
      }
      return {
        success: false,
        error: err.body?.message ?? 'Registration failed. Please try again.',
      };
    }
    console.log('Error registering dealer application:', err);

    return {
      success: false,
      error: 'Unable to submit dealer application. Please try again.',
    };
  }
}
