-- label = หมายเลขห้องในอาคาร (1–10); แสดงผลเป็น 261 (อาคารX/ห้องY)
UPDATE "Room" SET label = '1'  WHERE "buildingId" = 'b1' AND label IN ('261/0', '101');
UPDATE "Room" SET label = '2'  WHERE "buildingId" = 'b1' AND label IN ('261/1', '102');
UPDATE "Room" SET label = '3'  WHERE "buildingId" = 'b1' AND label IN ('261/2', '103');
UPDATE "Room" SET label = '4'  WHERE "buildingId" = 'b1' AND label IN ('261/3', '104');
UPDATE "Room" SET label = '5'  WHERE "buildingId" = 'b1' AND label IN ('261/4', '105');
UPDATE "Room" SET label = '6'  WHERE "buildingId" = 'b1' AND label IN ('261/5', '106');
UPDATE "Room" SET label = '7'  WHERE "buildingId" = 'b1' AND label IN ('261/6', '107');
UPDATE "Room" SET label = '8'  WHERE "buildingId" = 'b1' AND label IN ('261/7', '108');
UPDATE "Room" SET label = '9'  WHERE "buildingId" = 'b1' AND label IN ('261/8', '109');
UPDATE "Room" SET label = '10' WHERE "buildingId" = 'b1' AND label IN ('261/9', '110');

UPDATE "Room" SET label = '1'  WHERE "buildingId" = 'b2' AND label IN ('261/10', '201');
UPDATE "Room" SET label = '2'  WHERE "buildingId" = 'b2' AND label IN ('261/11', '202');
UPDATE "Room" SET label = '3'  WHERE "buildingId" = 'b2' AND label IN ('261/12', '203');
UPDATE "Room" SET label = '4'  WHERE "buildingId" = 'b2' AND label IN ('261/13', '204');
UPDATE "Room" SET label = '5'  WHERE "buildingId" = 'b2' AND label IN ('261/14', '205');
UPDATE "Room" SET label = '6'  WHERE "buildingId" = 'b2' AND label IN ('261/15', '206');
UPDATE "Room" SET label = '7'  WHERE "buildingId" = 'b2' AND label IN ('261/16', '207');
UPDATE "Room" SET label = '8'  WHERE "buildingId" = 'b2' AND label IN ('261/17', '208');
UPDATE "Room" SET label = '9'  WHERE "buildingId" = 'b2' AND label IN ('261/18', '209');
UPDATE "Room" SET label = '10' WHERE "buildingId" = 'b2' AND label IN ('261/19', '210');
