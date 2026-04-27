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

// Dealer step 4: upload docs, create application, set role, advance step.
export async function completeDealerStep4(
  formData: FormData,
): Promise<{ success: boolean; error?: string; documentUrls?: string[] }> {
  const userId = await getSessionUserId();
  if (!userId) return { success: false, error: 'Not authenticated' };

  const businessName = formData.get('businessName') as string;
  const city = formData.get('city') as string;
  const addressFormatted = formData.get('addressFormatted') as string;
  const addressPlaceId = formData.get('addressPlaceId') as string;
  const addressLatitude = Number(formData.get('addressLatitude'));
  const addressLongitude = Number(formData.get('addressLongitude'));
  const files = formData.getAll('documents') as File[];

  if (!Number.isFinite(addressLatitude) || !Number.isFinite(addressLongitude)) {
    return { success: false, error: 'Please select an address from the suggestions.' };
  }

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
           "registrationStep" = 'dealer_5'
       WHERE id = $6`,
      [addressFormatted, addressPlaceId, city, addressLatitude, addressLongitude, userId],
    );

    await client.query(
      `INSERT INTO dealer_applications (
         user_id, business_name, business_city,
         address_formatted, address_place_id, verification_documents, status
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, 'pending')
       ON CONFLICT (user_id) DO UPDATE SET
         business_name = EXCLUDED.business_name,
         business_city = EXCLUDED.business_city,
         address_formatted = EXCLUDED.address_formatted,
         address_place_id = EXCLUDED.address_place_id,
         verification_documents = EXCLUDED.verification_documents,
         status = 'pending',
         submitted_at = now(),
         updated_at = now()`,
      [userId, businessName, city, addressFormatted, addressPlaceId, JSON.stringify(urls)],
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return { success: true, documentUrls: urls };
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
  documentUrls: string[];
} | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const { rows } = await pool.query(
    `SELECT business_name, business_city, address_formatted, verification_documents
     FROM dealer_applications WHERE user_id = $1 LIMIT 1`,
    [userId],
  );

  if (rows.length === 0) return null;
  return {
    businessName: rows[0].business_name,
    city: rows[0].business_city,
    addressFormatted: rows[0].address_formatted,
    documentUrls: (rows[0].verification_documents as string[]) ?? [],
  };
}
