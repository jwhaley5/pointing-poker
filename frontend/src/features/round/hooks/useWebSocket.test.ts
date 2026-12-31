import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { useWebSocket } from "./useWebSocket"

const sockets: FakeSocket[] = []
class FakeSocket {
  static OPEN = 1
  readyState = 1
  send = vi.fn()
  close = vi.fn()
  onopen = () => {}
  onclose = () => {}
  onmessage = (_event: { data: string }) => {}
  constructor() {
    sockets.push(this)
  }
  room(identity = {}) {
    this.onmessage({ data: JSON.stringify({ type: "room", roomId: "a", ...identity }) })
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("WebSocket", FakeSocket)
})
afterEach(() => {
  cleanup()
  sockets.length = 0
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it.each(["member", "observer"] as const)("rejoins a %s without replaying actions", (role) => {
  const { result, unmount } = renderHook(() => useWebSocket("a"))
  const first = sockets[0]
  const join = { action: "join", roomId: "a", role, name: "Test", participantId: "test-user" } as const
  const identity = role === "member"
    ? { currentMemberId: "test-user", members: [{ memberId: "test-user", present: true }] }
    : { currentObserverId: "test-user", observers: [{ observerId: "test-user", present: true }] }
  act(() => {
    first.onopen()
    result.current.send(join)
    first.room(identity)
    first.room()
  })
  expect(result.current.snap).toMatchObject(identity)
  act(() => {
    first.onclose()
    result.current.send({ action: "vote", roomId: "a", value: "3" })
    vi.advanceTimersByTime(1000)
    sockets[1].onopen()
    sockets[1].room({ currentMemberId: "test-user", currentObserverId: "test-user" })
    first.room(identity)
  })
  expect(sockets[1].close).not.toHaveBeenCalled()
  expect(result.current.wsReady).toBe(false)
  expect(sockets[1].send).toHaveBeenCalledExactlyOnceWith(JSON.stringify({ ...join, automaticRetry: true }))
  act(() => sockets[1].room(identity))
  expect(result.current.wsReady).toBe(true)
  act(() => sockets[1].onclose())
  unmount()
  vi.advanceTimersByTime(600000)
  expect(sockets).toHaveLength(2)
})

it("repairs presence after a delayed disconnect marks a rejoined member absent", () => {
  const { result } = renderHook(() => useWebSocket("a"))
  act(() => {
    sockets[0].onopen()
    result.current.send({ action: "join", roomId: "a", name: "Test", participantId: "test-user" })
    sockets[0].room({ currentMemberId: "test-user", members: [{ memberId: "test-user", present: true }] })
  })
  expect(result.current.wsReady).toBe(true)
  act(() => {
    sockets[0].room({ currentMemberId: "test-user", members: [{ memberId: "test-user", present: false }] })
    vi.advanceTimersByTime(1000)
    sockets[1].onopen()
  })
  expect(result.current.wsReady).toBe(false)
  expect(JSON.parse(sockets[1].send.mock.calls[0][0]).action).toBe("join")
})

it("syncs only after joining and replaces a silent connection", () => {
  const { result } = renderHook(() => useWebSocket("a"))
  act(() => {
    sockets[0].onopen()
    sockets[0].room()
    vi.advanceTimersByTime(240000)
    expect(sockets[0].send).toHaveBeenCalledOnce()
    result.current.send({ action: "join", roomId: "a", name: "Test", participantId: "test-user" })
    sockets[0].room({ currentMemberId: "test-user", members: [{ memberId: "test-user", present: true }] })
    vi.advanceTimersByTime(240000)
  })
  expect(sockets[0].send).toHaveBeenCalledTimes(3)
  expect(sockets[0].send).toHaveBeenLastCalledWith(JSON.stringify({ action: "sync", roomId: "a" }))
  act(() => { vi.advanceTimersByTime(31000) })
  expect(sockets[0].close).toHaveBeenCalledOnce()
  expect(sockets).toHaveLength(2)
})
