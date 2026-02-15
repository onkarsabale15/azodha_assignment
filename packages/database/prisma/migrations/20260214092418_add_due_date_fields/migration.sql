-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "dueString" TEXT,
ADD COLUMN     "dueTimezone" TEXT,
ADD COLUMN     "isRecurring" BOOLEAN NOT NULL DEFAULT false;
