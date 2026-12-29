-- AlterEnum
ALTER TYPE "CodePurpose" ADD VALUE 'contact';

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "phone" DROP NOT NULL;

-- AlterTable
ALTER TABLE "otp_codes" ALTER COLUMN "phone" DROP NOT NULL,
ADD COLUMN     "email" TEXT;

-- CreateIndex
CREATE INDEX "otp_codes_email_createdAt_idx" ON "otp_codes"("email", "createdAt");

-- Prisma can't express these: everyone can be reached, and a code belongs to one phone or one email.
ALTER TABLE "users" ADD CONSTRAINT "users_phone_or_email" CHECK ("phone" IS NOT NULL OR "email" IS NOT NULL);
ALTER TABLE "otp_codes" ADD CONSTRAINT "otp_codes_phone_or_email" CHECK (("phone" IS NULL) <> ("email" IS NULL));
