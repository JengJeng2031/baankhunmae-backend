-- AlterTable
ALTER TABLE "Rental" ADD COLUMN     "electricMeterOnMoveIn" INTEGER,
ADD COLUMN     "leaseDepositReceiptFilePath" TEXT,
ADD COLUMN     "leaseInvoiceFilePath" TEXT,
ADD COLUMN     "leaseMoveInReceiptFilePath" TEXT,
ADD COLUMN     "leasePaymentReceiptFilePath" TEXT,
ADD COLUMN     "waterMeterOnMoveIn" INTEGER;

-- CreateTable
CREATE TABLE "RoomInventoryItem" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomInventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoomInventoryItem_roomId_idx" ON "RoomInventoryItem"("roomId");

-- AddForeignKey
ALTER TABLE "RoomInventoryItem" ADD CONSTRAINT "RoomInventoryItem_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
