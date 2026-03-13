-- CreateEnum
CREATE TYPE "ManagedPageType" AS ENUM ('page', 'profile');

-- CreateEnum
CREATE TYPE "RepostStatus" AS ENUM ('pending', 'posted', 'failed');

-- CreateEnum
CREATE TYPE "AutomationStatus" AS ENUM ('running', 'paused');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facebook_accounts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "cookie_data" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "facebook_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "managed_pages" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "facebook_page_id" TEXT NOT NULL,
    "page_name" TEXT NOT NULL,
    "page_type" "ManagedPageType" NOT NULL DEFAULT 'page',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "managed_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_pages" (
    "id" TEXT NOT NULL,
    "managed_page_id" TEXT NOT NULL,
    "source_page_name" TEXT NOT NULL,
    "source_page_url" TEXT NOT NULL,
    "last_scan_time" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "source_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posts" (
    "id" TEXT NOT NULL,
    "source_page_id" TEXT NOT NULL,
    "facebook_post_id" TEXT NOT NULL,
    "original_content" TEXT NOT NULL,
    "rewritten_content" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reposts" (
    "id" TEXT NOT NULL,
    "managed_page_id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "facebook_repost_id" TEXT,
    "status" "RepostStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reposts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_jobs" (
    "id" TEXT NOT NULL,
    "managed_page_id" TEXT NOT NULL,
    "status" "AutomationStatus" NOT NULL DEFAULT 'paused',
    "scan_interval_seconds" INTEGER NOT NULL DEFAULT 300,
    "last_run" TIMESTAMP(3),

    CONSTRAINT "automation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "facebook_accounts_user_id_idx" ON "facebook_accounts"("user_id");

-- CreateIndex
CREATE INDEX "managed_pages_user_id_idx" ON "managed_pages"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "managed_pages_user_id_facebook_page_id_key" ON "managed_pages"("user_id", "facebook_page_id");

-- CreateIndex
CREATE INDEX "source_pages_managed_page_id_idx" ON "source_pages"("managed_page_id");

-- CreateIndex
CREATE INDEX "posts_source_page_id_idx" ON "posts"("source_page_id");

-- CreateIndex
CREATE UNIQUE INDEX "posts_source_page_id_facebook_post_id_key" ON "posts"("source_page_id", "facebook_post_id");

-- CreateIndex
CREATE INDEX "reposts_managed_page_id_idx" ON "reposts"("managed_page_id");

-- CreateIndex
CREATE INDEX "reposts_post_id_idx" ON "reposts"("post_id");

-- CreateIndex
CREATE UNIQUE INDEX "automation_jobs_managed_page_id_key" ON "automation_jobs"("managed_page_id");

-- AddForeignKey
ALTER TABLE "facebook_accounts" ADD CONSTRAINT "facebook_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "managed_pages" ADD CONSTRAINT "managed_pages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_pages" ADD CONSTRAINT "source_pages_managed_page_id_fkey" FOREIGN KEY ("managed_page_id") REFERENCES "managed_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_source_page_id_fkey" FOREIGN KEY ("source_page_id") REFERENCES "source_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reposts" ADD CONSTRAINT "reposts_managed_page_id_fkey" FOREIGN KEY ("managed_page_id") REFERENCES "managed_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reposts" ADD CONSTRAINT "reposts_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_jobs" ADD CONSTRAINT "automation_jobs_managed_page_id_fkey" FOREIGN KEY ("managed_page_id") REFERENCES "managed_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
