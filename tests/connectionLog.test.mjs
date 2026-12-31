import test from 'node:test'
import assert from 'node:assert/strict'
import { disconnectEvent, rejoinEvent } from '../functions/lib/connectionLog.ts'

test('correlates disconnect and rejoin without logging invite or raw reason', () => {
  const event = disconnectEvent({ connectedAt: 1000, requestTimeEpoch: 7201000,
    disconnectStatusCode: 1001, disconnectReason: 'private text', roomId: 'test-room' }, 'random-key')
  assert.equal(event.connectionDurationSeconds, 7200)
  assert.equal(event.reason, 'going_away')
  assert.ok(event.roomKey)
  assert.equal(event.roomKey, rejoinEvent('random-key', true).roomKey)
  assert.doesNotMatch(JSON.stringify(event), /test-room|private text/)
  assert.equal(rejoinEvent('random-key', true).source, 'automatic_retry')
  assert.equal(rejoinEvent().source, 'session_or_manual')
  assert.equal(rejoinEvent().roomKey, undefined)
})

test('missing gateway metadata does not invent a duration or cause', () => {
  const event = disconnectEvent({})
  assert.equal(event.connectionDurationSeconds, undefined)
  assert.equal(event.reason, 'other')
})
