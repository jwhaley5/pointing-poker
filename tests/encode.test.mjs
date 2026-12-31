import test from 'node:test'
import assert from 'node:assert/strict'
import { encodeRoom } from '../functions/lib/encode.ts'

test('small rooms keep the original wire format', () => {
  const room = { type: 'room', roundHistory: [{ title: 'First' }] }
  assert.deepEqual(JSON.parse(encodeRoom(room)), room)
})

test('long meetings retain identity, votes and the newest history in one UTF-8 frame', () => {
  const room = {
    type: 'room', currentMemberId: 'member', currentRoundVotes: { member: '5' },
    roundHistory: Array.from({ length: 100 }, (_, i) => ({
      roundNumber: 100 - i, title: '界'.repeat(150), votes: { member: '3' },
    })),
  }
  const bytes = encodeRoom(room)
  assert.ok(bytes.length <= 32768)
  const parsed = JSON.parse(bytes)
  assert.ok(parsed.roundHistory.length > 0 && parsed.roundHistory.length < 100)
  assert.deepEqual(parsed, {
    ...room, historyTruncated: true, roundHistory: room.roundHistory.slice(0, parsed.roundHistory.length),
  })
  assert.equal(room.roundHistory.length, 100)
})
