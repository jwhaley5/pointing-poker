// Use only the independent random key; older rooms have no correlation key.
export function disconnectEvent(context: {
  connectedAt: number;
  requestTimeEpoch: number;
  disconnectStatusCode?: number;
}, roomKey?: string | null) {
  const { connectedAt, requestTimeEpoch, disconnectStatusCode: code } = context;
  const duration = requestTimeEpoch - connectedAt;
  // A close reason may contain arbitrary client text. Only log categories.
  const reason = code === 1000 ? "normal" : code === 1001 ? "going_away"
    : code === 1006 ? "abnormal" : code === 1009 ? "too_large"
    : code === 1011 ? "server_error" : "other";
  return {
    event: "websocket_disconnected",
    roomKey: roomKey ?? undefined,
    disconnectedAtMs: requestTimeEpoch,
    connectionDurationSeconds: Number.isFinite(duration) && duration >= 0
      ? Math.floor(duration / 1000) : undefined,
    disconnectStatusCode: typeof code === "number" ? code : undefined,
    reason,
  };
}

export function rejoinEvent(roomKey?: string, automatic?: boolean) {
  return {
    event: "participant_rejoined",
    roomKey,
    source: automatic === true ? "automatic_retry" : "session_or_manual",
  };
}
