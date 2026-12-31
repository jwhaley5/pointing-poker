import { Link } from '@tanstack/react-router'
import { GiPokerHand } from 'react-icons/gi'
import { ThemeSwitcher } from '@/utils/ThemeSwitcher'

export default function Header() {
	return (
		<header className="absolute z-50 w-full border-b border-base-300/70 bg-base-100 text-base-content">
			<div className="mx-auto flex h-16 max-w-6xl items-center justify-between pl-5 pr-3 md:px-8">
				<Link
					to="/"
					className="flex items-center gap-2 font-bold text-xl tracking-tight hover:opacity-80"
				>
					<GiPokerHand
						size="2rem"
						className="text-primary"
						aria-hidden="true"
					/>
					Pointing Poker
				</Link>
				<ThemeSwitcher />
			</div>
		</header>
	)
}
