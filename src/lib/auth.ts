import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  }),
  emailAndPassword: {
    enabled: true,
  },
  plugins: [admin()],
  user: {
    additionalFields: {
      // role is managed by the admin plugin — do not redeclare here
      phone: {
        type: "string",
        required: false,
      },
      postalCode: {
        type: "string",
        required: false,
      },
      postalArea: {
        type: "string",
        required: false,
      },
    },
  },
});

export type Auth = typeof auth;
