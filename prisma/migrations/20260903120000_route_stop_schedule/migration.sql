-- AlterTable
ALTER TABLE "transport_routes" ADD COLUMN "pickupDepartAt" INTEGER;
ALTER TABLE "transport_routes" ADD COLUMN "dropDepartAt" INTEGER;

-- AlterTable
ALTER TABLE "transport_route_stops" ADD COLUMN "pickupArriveAt" INTEGER;
ALTER TABLE "transport_route_stops" ADD COLUMN "dropArriveAt" INTEGER;
