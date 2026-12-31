import { randomUUID } from "crypto";
import type { APIGatewayProxyWebsocketEventV2 } from "aws-lambda";
import { get, listRoomItems, pk, put, skConnection, update } from "./lib/db";
import {
  activeConnectionsFromItems,
  broadcastPersonalized,
  buildRoomBroadcast,
} from "./lib/ws";
import { parseAndValidate } from "./lib/validation";
import { rejoinEvent } from "./lib/connectionLog";
import type {
  RoomConnectionRecord,
  RoomRecord,
} from "./lib/types";

export async function handler(event: APIGatewayProxyWebsocketEventV2) {
  const { connectionId } = event.requestContext;
  const payload = parseAndValidate(event.body);

  if (!payload || payload.action !== "join") {
    return { statusCode: 400, body: "Invalid join message" };
  }

  const { roomId, name, role = "member" } = payload;
  const room = await get<RoomRecord>({ PK: pk(roomId), SK: "ROOM" });

  if (!room) {
    return { statusCode: 404, body: "Room not found" };
  }

  const now = Math.floor(Date.now() / 1000);
  const connectionTtl = now + 60 * 60 * 24;
  const roomTtl = room.ttl;
  const participantId = payload.participantId ?? randomUUID();
  const trimmedName = name.trim();
  const connectionRecord: RoomConnectionRecord = {
    PK: pk(roomId),
    SK: skConnection(connectionId),
    connectionId,
    participantId,
    role,
    ttl: connectionTtl,
  };
  await put(connectionRecord);

  const observer = role === "observer";
  const previous = await update(
    {
      PK: pk(roomId),
      SK: `${observer ? "OBSERVER" : "MEMBER"}#${participantId}`,
    },
    "SET #id = :id, #name = :name, present = :present, " +
      "joinedAt = if_not_exists(joinedAt, :now), lastJoinedAt = :now, #ttl = :ttl",
    { "#id": observer ? "observerId" : "memberId", "#name": "name", "#ttl": "ttl" },
    { ":id": participantId, ":name": trimmedName, ":present": true, ":now": now, ":ttl": roomTtl },
    "ALL_OLD",
  );

  await update(
    { PK: `CONN#${connectionId}`, SK: "META" },
    "SET roomId = :roomId, #role = :role, participantId = :participantId, #ttl = :ttl, logKey = :logKey",
    { "#role": "role", "#ttl": "ttl" },
    {
      ":roomId": roomId,
      ":logKey": room.logKey ?? null,
      ":role": role,
      ":participantId": participantId,
      ":ttl": connectionTtl,
    },
  );

  if (previous?.joinedAt) {
    console.info(JSON.stringify(rejoinEvent(room.logKey, payload.automaticRetry)));
  }

  // Build and broadcast snapshot
  const items = await listRoomItems(roomId);
  const connections = activeConnectionsFromItems(items);
  const roomBroadcast = buildRoomBroadcast(roomId, items);

  await broadcastPersonalized(connections, roomBroadcast);

  return { statusCode: 200 };
}
