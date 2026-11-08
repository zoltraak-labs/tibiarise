-- Visitor ratings for the public tools (AggregateRating structured data).
--
-- Safe on a populated database: one new empty table and its indexes. No
-- existing table is touched.

-- CreateTable
CREATE TABLE "ToolRating" (
    "id" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "voterHash" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ToolRating_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ToolRating_tool_idx" ON "ToolRating"("tool");

-- CreateIndex
CREATE UNIQUE INDEX "ToolRating_tool_voterHash_key" ON "ToolRating"("tool", "voterHash");
