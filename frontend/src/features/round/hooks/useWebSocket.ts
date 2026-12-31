import { useEffect, useRef, useState } from "react"
import type {
  ClientMessage, JoinMessage, ServerMessage, Snapshot,
} from "@pointing-poker/shared-types"

export function useWebSocket(roomId: string) {
  const [wsReady, setWsReady] = useState(false)
  const socketRef = useRef<WebSocket | null>(null)
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const sendRef = useRef<(payload: ClientMessage) => void>(() => {})

  useEffect(() => {
    let join: JoinMessage | undefined
    let attempts = 0
    let retry: number | undefined
    let deadline: number | undefined
    let heartbeat: number | undefined
    const sync = { action: "sync", roomId } as const

    function disconnect() {
      window.clearTimeout(retry)
      window.clearTimeout(deadline)
      window.clearInterval(heartbeat)
      const ws = socketRef.current
      socketRef.current = null
      sendRef.current = () => {}
      ws?.close()
    }

    function connect() {
      const ws = new WebSocket(import.meta.env.VITE_WS_URL)
      socketRef.current = ws
      let joining = false

      function reconnect() {
        if (socketRef.current !== ws) return
        disconnect()
        setWsReady(false)
        // Stagger retries when an entire meeting hits the gateway lifetime limit.
        const delay = Math.min(30000, 1000 * 2 ** attempts++)
        retry = window.setTimeout(connect, delay * (0.5 + Math.random() / 2))
      }

      function requestSnapshot(payload: JoinMessage | typeof sync) {
        if (ws.readyState !== WebSocket.OPEN) return reconnect()
        joining = payload.action === "join"
        window.clearTimeout(deadline)
        deadline = window.setTimeout(reconnect, 30000)
        ws.send(JSON.stringify(payload))
      }

      deadline = window.setTimeout(reconnect, 30000)
      ws.onclose = ws.onerror = reconnect
      ws.onopen = () => {
        if (socketRef.current !== ws) return
        sendRef.current = (payload) => {
          if (payload.action === "join") {
            join = payload
            setWsReady(false)
            requestSnapshot(payload)
          } else if (!joining && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(payload))
          }
        }
        if (!join) setWsReady(true)
        requestSnapshot(join ? { ...join, automaticRetry: true } : sync)
        heartbeat = window.setInterval(() => {
          if (join && !joining) requestSnapshot(sync)
        }, 4 * 60000)
      }
      ws.onmessage = (event) => {
        if (socketRef.current !== ws) return
        let msg: ServerMessage
        try {
          msg = JSON.parse(event.data)
        } catch {
          return
        }
        if (msg?.type !== "room" || msg.roomId !== roomId) return
        // An initial sync can arrive after join. Never replace a personalized view with it.
        if (join) {
          const id = join.role === "observer" ? msg.currentObserverId : msg.currentMemberId
          if (!id || id !== join.participantId) return
          // A late disconnect from the previous socket may overwrite presence.
          const present = join.role === "observer"
            ? msg.observers?.some(o => o.observerId === id && o.present)
            : msg.members?.some(m => m.memberId === id && m.present)
          if (!present) {
            // A concurrent broadcast can arrive before the join write finishes.
            // Keep the existing deadline until we receive a complete snapshot.
            if (!joining) reconnect()
            return
          }
        }
        window.clearTimeout(deadline)
        attempts = 0
        joining = false
        setSnap(msg)
        setWsReady(true)
      }
    }

    setWsReady(false)
    setSnap(null)
    connect()
    return disconnect
  }, [roomId])

  return {
    socket: socketRef.current,
    wsReady,
    send: (payload: ClientMessage) => sendRef.current(payload),
    snap,
    setSnap,
  }
}
