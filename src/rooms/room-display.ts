/** เลขที่อยู่รวม (ทุกห้องใช้ 261) — แยกห้องด้วย (อาคารX/ห้องY) */
export const ROOM_ADDRESS_PREFIX = '261';

export const BUILDING1_DAILY_ROOM_COUNT = 4;

export type RoomBuildingRef = { id: string; code: string };

export function roomDisplaySuffixFromLabel(
  buildingId: string,
  label: string,
): number | null {
  const roomNo = roomNumberInBuildingFromLabel(buildingId, label);
  if (roomNo == null) return null;
  if (buildingId === 'b1') {
    if (roomNo <= BUILDING1_DAILY_ROOM_COUNT) return null;
    if (roomNo <= 10) return roomNo - 1;
  }
  if (buildingId === 'b2' && roomNo >= 1 && roomNo <= 10) {
    return roomNo + 9;
  }
  return null;
}

export function buildingRoomNumberFromSuffix(
  buildingId: string,
  suffix: number,
): number | null {
  if (buildingId === 'b1' && suffix >= 4 && suffix <= 9) return suffix + 1;
  if (buildingId === 'b2' && suffix >= 10 && suffix <= 19) return suffix - 9;
  if (buildingId === 'b1' && suffix >= 0 && suffix <= 3) return suffix + 1;
  return null;
}

export function roomLabelForBuildingRoom(
  buildingId: string,
  roomNoInBuilding: number,
): string | null {
  if (
    (buildingId === 'b1' || buildingId === 'b2') &&
    roomNoInBuilding >= 1 &&
    roomNoInBuilding <= 10
  ) {
    return String(roomNoInBuilding);
  }
  return null;
}

function legacyRoomNumberInBuilding(
  buildingId: string,
  label: string,
): number | null {
  const n = Number.parseInt(label.trim(), 10);
  if (!Number.isFinite(n)) return null;
  if (buildingId === 'b1' && n >= 101 && n <= 110) return n - 100;
  if (buildingId === 'b2' && n >= 201 && n <= 210) return n - 200;
  return null;
}

export function roomNumberInBuildingFromLabel(
  buildingId: string,
  label: string,
): number | null {
  const trimmed = label.trim();

  const legacy261 = new RegExp(`^${ROOM_ADDRESS_PREFIX}/(\\d+)$`).exec(trimmed);
  if (legacy261) {
    const suffix = Number.parseInt(legacy261[1]!, 10);
    return buildingRoomNumberFromSuffix(buildingId, suffix);
  }

  const n = Number.parseInt(trimmed, 10);
  if (Number.isFinite(n) && n >= 1 && n <= 10) {
    if (buildingId === 'b1' || buildingId === 'b2') return n;
  }

  return legacyRoomNumberInBuilding(buildingId, trimmed);
}

export function compareRoomLabels(
  buildingId: string,
  labelA: string,
  labelB: string,
): number {
  const noA = roomNumberInBuildingFromLabel(buildingId, labelA);
  const noB = roomNumberInBuildingFromLabel(buildingId, labelB);
  if (noA != null && noB != null) return noA - noB;
  if (noA != null) return -1;
  if (noB != null) return 1;
  return labelA.localeCompare(labelB, 'th');
}

export function formatRoomAddressDisplay(
  label: string,
  building: RoomBuildingRef,
): string {
  const code = building.code.trim() || 'อาคาร';
  const roomNo = roomNumberInBuildingFromLabel(building.id, label);
  if (roomNo != null) {
    const suffix = roomDisplaySuffixFromLabel(building.id, label);
    if (suffix != null) {
      return `${ROOM_ADDRESS_PREFIX}/${suffix} (${code}/ห้อง${roomNo})`;
    }
    return `${ROOM_ADDRESS_PREFIX} (${code}/ห้อง${roomNo})`;
  }
  return code ? `${label.trim()} (${code})` : label.trim();
}
