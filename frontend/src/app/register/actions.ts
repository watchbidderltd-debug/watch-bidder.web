'use server';

import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import pool from '@/lib/db';

export async function checkEmailAvailability(
  email: string,
): Promise<{ available: boolean; hasIncompleteRegistration: boolean }> {
  const { rows } = await pool.query(
    'SELECT id, "registrationStep" FROM "user" WHERE email = $1 LIMIT 1',
    [email.toLowerCase().trim()],
  );
  if (rows.length === 0) return { available: true, hasIncompleteRegistration: false };
  return {
    available: false,
    hasIncompleteRegistration: rows[0].registrationStep !== null,
  };
}

async function getSessionUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

// Called right after authClient.signUp.email() succeeds on the client.
// Sets phone (in case signUp didn't persist it) and marks registration as in-progress.
export async function initOnboarding(
  accountType: 'seller' | 'dealer',
  phone: string,
): Promise<{ success: boolean; error?: string }> {
  const userId = await getSessionUserId();
  if (!userId) return { success: false, error: 'Not authenticated' };

  await pool.query(
    `UPDATE "user"
     SET phone = $1,
         "registrationStep" = $2
     WHERE id = $3`,
    [phone, `${accountType}_4`, userId],
  );
  return { success: true };
}

// Seller step 4: save postal code, set role, advance step.
export async function completeSellerStep4(
  postalCode: string,
): Promise<{ success: boolean; error?: string }> {
  const userId = await getSessionUserId();
  if (!userId) return { success: false, error: 'Not authenticated' };

  await pool.query(
    `UPDATE "user"
     SET "postalCode" = $1,
         role = 'seller',
         "registrationStep" = 'seller_5'
     WHERE id = $2`,
    [postalCode, userId],
  );
  return { success: true };
}

// Called on entry to dealer step 4. Pre-creates an empty dealer_applications
// row with status='draft' so the dealer can upload typed documents via the
// authenticated POST /dealer/documents endpoint before clicking Continue.
export async function ensureDealerApplicationDraft(): Promise<{
  success: boolean;
  error?: string;
}> {
  const userId = await getSessionUserId();
  if (!userId) return { success: false, error: 'Not authenticated' };

  await pool.query(
    `INSERT INTO dealer_applications (
       user_id, business_name, business_city,
       address_formatted, address_place_id, status
     )
     VALUES ($1, '', '', '', '', 'draft')
     ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  return { success: true };
}

// Dealer step 4 submit: update business details, flip draft→pending, advance step.
// File uploads have already happened incrementally via /dealer/documents.
export async function completeDealerStep4(values: {
  businessName: string;
  city: string;
  addressFormatted: string;
  addressPlaceId: string;
  addressLatitude: number;
  addressLongitude: number;
  // Optional website + social links, already validated + normalized client-side.
  socialLinks: Record<string, string>;
}): Promise<{ success: boolean; error?: string }> {
  const userId = await getSessionUserId();
  if (!userId) return { success: false, error: 'Not authenticated' };

  if (
    !Number.isFinite(values.addressLatitude) ||
    !Number.isFinite(values.addressLongitude)
  ) {
    return {
      success: false,
      error: 'Please select an address from the suggestions.',
    };
  }

  // Server-side check: all 3 required document types must be present.
  const { rows: docRows } = await pool.query(
    `SELECT DISTINCT dd.document_type
     FROM dealer_documents dd
     JOIN dealer_applications da ON dd.dealer_application_id = da.id
     WHERE da.user_id = $1`,
    [userId],
  );
  const present = new Set(
    docRows.map((r: { document_type: string }) => r.document_type),
  );
  const required = [
    'company_registration',
    'business_address_proof',
    'director_id',
  ];
  const missing = required.filter((t) => !present.has(t));
  if (missing.length > 0) {
    return {
      success: false,
      error: `Missing required documents: ${missing.join(', ')}`,
    };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE "user"
       SET role = 'dealer_pending',
           "address_formatted" = $1,
           "address_place_id" = $2,
           "postalArea" = $3,
           "address_latitude" = $4,
           "address_longitude" = $5,
           social_links = $6,
           "registrationStep" = 'dealer_5'
       WHERE id = $7`,
      [
        values.addressFormatted,
        values.addressPlaceId,
        values.city,
        values.addressLatitude,
        values.addressLongitude,
        JSON.stringify(values.socialLinks ?? {}),
        userId,
      ],
    );

    await client.query(
      `UPDATE dealer_applications
       SET business_name = $1,
           business_city = $2,
           address_formatted = $3,
           address_place_id = $4,
           status = 'pending',
           submitted_at = now(),
           updated_at = now()
       WHERE user_id = $5`,
      [
        values.businessName,
        values.city,
        values.addressFormatted,
        values.addressPlaceId,
        userId,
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
}

// Step 5: clear registrationStep — user is fully registered.
export async function finalizeRegistration(): Promise<{ success: boolean; error?: string }> {
  const userId = await getSessionUserId();
  if (!userId) return { success: false, error: 'Not authenticated' };

  await pool.query(
    'UPDATE "user" SET "registrationStep" = NULL WHERE id = $1',
    [userId],
  );
  return { success: true };
}

// Used to restore dealer review data when resuming at step 5.
export async function getDealerApplicationSummary(): Promise<{
  businessName: string;
  city: string;
  addressFormatted: string;
} | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const { rows } = await pool.query(
    `SELECT business_name, business_city, address_formatted
     FROM dealer_applications WHERE user_id = $1 LIMIT 1`,
    [userId],
  );

  if (rows.length === 0) return null;
  return {
    businessName: rows[0].business_name,
    city: rows[0].business_city,
    addressFormatted: rows[0].address_formatted,
  };
}
