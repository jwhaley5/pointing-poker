import { useLayoutEffect, useState } from 'react'
import type { PropsWithChildren } from 'react'
import { ThemeContext } from './ThemeContext'
import type { Theme } from './types'

const system = window.matchMedia('(prefers-color-scheme: dark)')
const systemTheme = (): Theme => (system.matches ? 'dark' : 'light')

export function ThemeProvider({ children }: PropsWithChildren) {
	const [preference, setPreference] = useState<Theme | undefined>(() => {
		const saved = document.documentElement.dataset.theme
		return saved === 'light' || saved === 'dark' ? saved : undefined
	})
	const [device, setDevice] = useState(systemTheme)
	const theme = preference ?? device

	useLayoutEffect(() => {
		if (preference) return
		const update = () => setDevice(systemTheme())
		system.addEventListener('change', update)
		update()
		return () => system.removeEventListener('change', update)
	}, [preference])

	useLayoutEffect(() => {
		const root = document.documentElement
		root.dataset.theme = theme
		const color = getComputedStyle(root)
			.getPropertyValue('--color-base-100')
			.trim()
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute('content', color)
	}, [theme])

	function setTheme(next: Theme) {
		setPreference(next)
		try {
			localStorage.setItem('theme', next)
		} catch {
			// Keep the in-memory choice for this tab when storage is disabled.
		}
	}

	return (
		<ThemeContext.Provider value={{ theme, setTheme }}>
			{children}
		</ThemeContext.Provider>
	)
}
