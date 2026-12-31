import type { RoomBroadcast } from "@pointing-poker/shared-types";

// API Gateway limits a single WebSocket frame to 32 KiB, measured in UTF-8.
export function encodeRoom(room: RoomBroadcast) {
  const limit = 32 * 1024;
  const full = Buffer.from(JSON.stringify(room));
  if (full.length <= limit) return full;

  // History is newest first. Keep the current round and as much history as fits.
  const trimmed = { ...room, historyTruncated: true, roundHistory: [] as RoomBroadcast["roundHistory"] };
  let bytes = Buffer.byteLength(JSON.stringify(trimmed));
  for (const round of room.roundHistory) {
    bytes += Buffer.byteLength(JSON.stringify(round)) + (trimmed.roundHistory.length ? 1 : 0);
    if (bytes > limit) break;
    trimmed.roundHistory.push(round);
  }
  return Buffer.from(JSON.stringify(trimmed));
}
