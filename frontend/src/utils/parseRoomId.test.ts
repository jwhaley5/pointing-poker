import { expect, it } from 'vitest'
import { parseRoomId } from './parseRoomId'

it('accepts an ID or an invite with extra whitespace, query, or fragment', () => {
	expect(parseRoomId('  ABCD1234 ')).toBe('abcd1234')
	expect(parseRoomId('https://pointing.athlorium.com/ABCD1234/?x=y#test')).toBe(
		'abcd1234',
	)
	expect(parseRoomId(`${location.origin}/1234abcd`)).toBe('1234abcd')
})

it.each([
	'  ',
	'abc',
	'https://example.com/abcd1234',
	'/foo/abcd1234',
	'not-a-room',
])('rejects %s', (input) => {
	expect(parseRoomId(input)).toBeUndefined()
})
