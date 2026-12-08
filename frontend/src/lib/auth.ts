import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { Pool } from "pg";
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export const auth = betterAuth({
  trustedOrigins: process.env.BETTER_AUTH_URL
    ? [process.env.BETTER_AUTH_URL]
    : [],
  database: new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  }),
  emailAndPassword: {
    enabled: true,
    resetPasswordTokenExpiresIn: 3600, // 1 hour (in seconds)
    sendResetPassword: async ({ user, url }) => {
      await transporter.sendMail({
        from: process.env.SMTP_FROM ?? "noreply@watch-bidder.com",
        to: user.email,
        subject: "Reset your Watch Bidder password",
        html: `
          <p>Hi ${user.name ?? user.email},</p>
          <p>Click the link below to reset your password. It expires in 1 hour.</p>
          <p><a href="${url}">Reset password</a></p>
          <p>If you didn't request this, ignore this email.</p>
        `,
      });
    },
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
      addressFormatted: {
        type: "string",
        required: false,
      },
      addressPlaceId: {
        type: "string",
        required: false,
      },
      addressLatitude: {
        type: "string",
        required: false,
      },
      addressLongitude: {
        type: "string",
        required: false,
      },
      registrationStep: {
        type: "string",
        required: false,
      },
    },
  },
});

export type Auth = typeof auth;
