export function parseRoomId(input: string): string | undefined {
	const value = input.trim()
	if (/^[a-f0-9]{8}$/i.test(value)) return value.toLowerCase()
	try {
		const url = new URL(value)
		if (
			url.origin !== location.origin &&
			url.origin !== 'https://pointing.athlorium.com'
		)
			return
		return /^\/([a-f0-9]{8})\/?$/i.exec(url.pathname)?.[1].toLowerCase()
	} catch {
		return undefined
	}
}
