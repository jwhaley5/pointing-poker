import { FiMoon, FiSun } from 'react-icons/fi'
import { useTheme } from './ThemeContext'

export function ThemeSwitcher() {
	const { theme, setTheme } = useTheme()
	const next = theme === 'light' ? 'dark' : 'light'
	const Icon = next === 'dark' ? FiMoon : FiSun
	const label = `Switch to ${next} mode`

	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			className="btn btn-circle btn-ghost size-11 text-base-content"
			onClick={() => setTheme(next)}
		>
			<Icon size={21} aria-hidden="true" />
		</button>
	)
}
