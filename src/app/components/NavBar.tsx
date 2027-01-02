'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'
import ThemeToggle from './ThemeToggle'

// Sections of the landing, in page order.
const SECTIONS = [
    { label: 'Inicio', id: 'inicio' },
    { label: 'Facultades', id: 'facultades' },
    { label: 'Motivación', id: 'motivacion' },
    { label: 'Equipo', id: 'equipo' },
    { label: 'FAQ', id: 'faq' },
]

const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kiin-primary-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kiin-bg)]'

const iconLinkClass =
    'inline-flex h-11 w-11 lg:h-9 lg:w-9 items-center justify-center rounded-full text-[var(--kiin-muted)] transition-colors hover:bg-[var(--kiin-primary-soft)] hover:text-[var(--kiin-primary-strong)]'

const AppLogo = () => {
    return (
        <Link
            href="/#inicio"
            className="flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kiin-primary-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kiin-bg)]"
            aria-label="Kiin, inicio"
        >
            <span className="flex h-8 w-8 items-center justify-center">
                <Image
                    src="/img/logo/color_black.png"
                    alt=""
                    className="h-8 w-8 object-contain dark:hidden"
                    width={32}
                    height={32}
                    priority
                />
                <Image
                    src="/img/logo/color_white.png"
                    alt=""
                    className="hidden h-8 w-8 object-contain dark:block"
                    width={32}
                    height={32}
                    loading="eager"
                />
            </span>
            <span className="font-quicksand text-[1.2rem] font-semibold leading-none tracking-tight text-gray-900 dark:text-white">
                Kiin
            </span>
        </Link>
    )
}

const NavBar: React.FC = () => {
    const pathname = usePathname() ?? '/'
    const [isOpen, setIsOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)
    const [section, setSection] = useState('inicio')
    const [pastHero, setPastHero] = useState(false)
    const isLanding = pathname === '/'

    useEffect(() => {
        let frame = 0

        const readScroll = (event?: Event) => {
            if (frame) return
            frame = window.requestAnimationFrame(() => {
                frame = 0
                const target = event?.target
                const top = target instanceof HTMLElement ? target.scrollTop : window.scrollY
                setScrolled(top > 8)
                // Only the landing has these sections: the current one is the last that passed 40% of the screen.
                const current = SECTIONS.filter(({ id }) => {
                    const element = document.getElementById(id)
                    return element && element.getBoundingClientRect().top < window.innerHeight * 0.4
                }).pop()
                if (current) setSection(current.id)
                const hero = document.getElementById('inicio')
                setPastHero(!!hero && hero.getBoundingClientRect().top < -360)
            })
        }

        readScroll()
        document.addEventListener('scroll', readScroll, { capture: true, passive: true })
        window.addEventListener('resize', readScroll, { passive: true })
        return () => {
            if (frame) window.cancelAnimationFrame(frame)
            document.removeEventListener('scroll', readScroll, true)
            window.removeEventListener('resize', readScroll)
        }
    }, [])

    useEffect(() => {
        setIsOpen(false)
        setScrolled(false)
        setPastHero(false)
        setSection('inicio')
    }, [pathname])

    return (
        <nav
            onKeyDown={(event) => event.key === 'Escape' && setIsOpen(false)}
            className={`relative z-40 w-full bg-[var(--kiin-bg)] transition-shadow duration-300 ${
                scrolled
                    ? 'shadow-[0_12px_32px_-18px_rgba(15,12,22,0.35)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.8)]'
                    : 'shadow-none'
            }`}
        >
            <div
                className={`flex w-full items-center gap-3 py-3 lg:min-h-[56px] lg:py-2 ${
                    isLanding ? 'mx-auto max-w-[1240px] px-5 sm:px-8' : 'px-4 sm:px-6 lg:px-8'
                }`}
            >
                <AppLogo />

                {isLanding && (
                    <Link
                        href="/generador"
                        className={`ml-auto inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-[#7c3aed] px-5 text-sm font-bold text-white transition duration-200 hover:bg-[#6d28d9] active:scale-[0.98] lg:order-last lg:ml-2 lg:min-h-9 ${focusRing} ${
                            pastHero ? '' : 'max-lg:invisible max-lg:opacity-0'
                        }`}
                    >
                        Armar mi horario
                    </Link>
                )}

                <button
                    type="button"
                    onClick={() => setIsOpen((open) => !open)}
                    className={`${isLanding ? '' : 'ml-auto'} inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)]/70 text-[var(--kiin-text)] transition-colors hover:bg-[var(--kiin-primary-soft)] hover:text-[var(--kiin-primary-strong)] lg:hidden ${focusRing}`}
                    aria-controls="navbar-default"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
                >
                    {isOpen ? (
                        <svg
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    ) : (
                        <svg
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M4 6h16M4 12h16M4 18h16"
                            />
                        </svg>
                    )}
                </button>

                <div
                    id="navbar-default"
                    className={`${
                        isOpen ? 'flex' : 'hidden'
                    } absolute inset-x-4 top-full flex-col gap-2 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-2 shadow-xl lg:static lg:ml-auto lg:flex lg:flex-row lg:items-center lg:gap-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
                >
                    <ul className="flex w-full flex-col gap-1 lg:w-auto lg:flex-row lg:items-center">
                        {SECTIONS.map(({ label, id }) => {
                            const active = isLanding && section === id

                            return (
                                <li key={id}>
                                    <Link
                                        href={`/#${id}`}
                                        onClick={() => setIsOpen(false)}
                                        className={`flex min-h-11 items-center rounded-full px-4 text-base font-semibold transition-colors lg:min-h-9 lg:px-3.5 lg:text-sm ${focusRing} ${
                                            active
                                                ? 'bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]'
                                                : 'text-[var(--kiin-muted)] hover:bg-[var(--kiin-surface-2)] hover:text-[var(--kiin-text)]'
                                        }`}
                                        aria-current={active ? 'location' : undefined}
                                    >
                                        {label}
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>

                    <div className="flex items-center justify-center gap-1 border-t border-[var(--kiin-border)] px-1 pt-2 lg:border-0 lg:pt-0">
                        <ThemeToggle />
                        <a
                            href="https://github.com/KiinMx/Kiin"
                            target="_blank"
                            rel="noreferrer"
                            className={iconLinkClass}
                            aria-label="GitHub de Kiin"
                        >
                            <svg
                                className="h-5 w-5"
                                viewBox="0 0 256 250"
                                fill="currentColor"
                                xmlns="http://www.w3.org/2000/svg"
                                preserveAspectRatio="xMidYMid"
                                aria-hidden="true"
                            >
                                <path d="M128.001 0C57.317 0 0 57.307 0 128.001c0 56.554 36.676 104.535 87.535 121.46 6.397 1.185 8.746-2.777 8.746-6.158 0-3.052-.12-13.135-.174-23.83-35.61 7.742-43.124-15.103-43.124-15.103-5.823-14.795-14.213-18.73-14.213-18.73-11.613-7.944.876-7.78.876-7.78 12.853.902 19.621 13.19 19.621 13.19 11.417 19.568 29.945 13.911 37.249 10.64 1.149-8.272 4.466-13.92 8.127-17.116-28.431-3.236-58.318-14.212-58.318-63.258 0-13.975 5-25.394 13.188-34.358-1.329-3.224-5.71-16.242 1.24-33.874 0 0 10.749-3.44 35.21 13.121 10.21-2.836 21.16-4.258 32.038-4.307 10.878.049 21.837 1.47 32.066 4.307 24.431-16.56 35.165-13.12 35.165-13.12 6.967 17.63 2.584 30.65 1.255 33.873 8.207 8.964 13.173 20.383 13.173 34.358 0 49.163-29.944 59.988-58.447 63.157 4.591 3.972 8.682 11.762 8.682 23.704 0 17.126-.148 30.91-.148 35.126 0 3.407 2.304 7.398 8.792 6.14C219.37 232.5 256 184.537 256 128.002 256 57.307 198.691 0 128.001 0Zm-80.06 182.34c-.282.636-1.283.827-2.194.39-.929-.417-1.45-1.284-1.15-1.922.276-.655 1.279-.838 2.205-.399.93.418 1.46 1.293 1.139 1.931Zm6.296 5.618c-.61.566-1.804.303-2.614-.591-.837-.892-.994-2.086-.375-2.66.63-.566 1.787-.301 2.626.591.838.903 1 2.088.363 2.66Zm4.32 7.188c-.785.545-2.067.034-2.86-1.104-.784-1.138-.784-2.503.017-3.05.795-.547 2.058-.055 2.861 1.075.782 1.157.782 2.522-.019 3.08Zm7.304 8.325c-.701.774-2.196.566-3.29-.49-1.119-1.032-1.43-2.496-.726-3.27.71-.776 2.213-.558 3.315.49 1.11 1.03 1.45 2.505.701 3.27Zm9.442 2.81c-.31 1.003-1.75 1.459-3.199 1.033-1.448-.439-2.395-1.613-2.103-2.626.301-1.01 1.747-1.484 3.207-1.028 1.446.436 2.396 1.602 2.095 2.622Zm10.744 1.193c.036 1.055-1.193 1.93-2.715 1.95-1.53.034-2.769-.82-2.786-1.86 0-1.065 1.202-1.932 2.733-1.958 1.522-.03 2.768.818 2.768 1.868Zm10.555-.405c.182 1.03-.875 2.088-2.387 2.37-1.485.271-2.861-.365-3.05-1.386-.184-1.056.893-2.114 2.376-2.387 1.514-.263 2.868.356 3.061 1.403Z" />
                            </svg>
                        </a>
                        <a
                            href="https://chat.whatsapp.com/EAGpgELClp5LodalNNOvqq"
                            target="_blank"
                            rel="noreferrer"
                            className={iconLinkClass}
                            aria-label="WhatsApp de Kiin"
                        >
                            <svg
                                className="h-5 w-5"
                                viewBox="0 0 16 16"
                                fill="currentColor"
                                aria-hidden="true"
                            >
                                <path
                                    fillRule="evenodd"
                                    clipRule="evenodd"
                                    d="M13.6376 2.32334C12.1421 0.825856 10.153 0.000759757 8.03365 0C3.66658 0 0.112432 3.55377 0.110912 7.92199C0.110152 9.31841 0.475216 10.6814 1.1685 11.8826L0.0444336 15.9883L4.24437 14.8867C5.40147 15.5181 6.70446 15.8504 8.03025 15.8508H8.03365C12.4 15.8508 15.9545 12.2967 15.956 7.92844C15.9568 5.8114 15.1336 3.8212 13.6376 2.32372V2.32334ZM8.03365 14.5129H8.031C6.84956 14.5125 5.69058 14.1949 4.67935 13.5951L4.43887 13.4523L1.94649 14.106L2.61166 11.6759L2.45514 11.4267C1.79605 10.3783 1.4477 9.16645 1.44846 7.92239C1.44998 4.29187 4.40392 1.33793 8.03635 1.33793C9.79515 1.33869 11.4484 2.02438 12.6917 3.26924C13.9351 4.51372 14.6192 6.16849 14.6185 7.92769C14.6169 11.5586 11.663 14.5125 8.03365 14.5125V14.5129ZM11.6455 9.5813C11.4476 9.48217 10.4744 9.00349 10.2928 8.93741C10.1112 8.87129 9.97942 8.83828 9.84757 9.03655C9.71577 9.23487 9.33628 9.68084 9.22079 9.81264C9.1053 9.94484 8.9898 9.96119 8.79188 9.86201C8.594 9.76287 7.95617 9.55394 7.19984 8.87965C6.61142 8.35465 6.21402 7.70661 6.09858 7.50829C5.98309 7.31001 6.08642 7.20287 6.18516 7.10449C6.27405 7.0156 6.38309 6.87315 6.48222 6.75766C6.58141 6.64217 6.61407 6.55938 6.68015 6.42754C6.74627 6.29534 6.71321 6.17989 6.66384 6.08071C6.61442 5.98157 6.21862 5.00716 6.05336 4.61096C5.89265 4.22501 5.72934 4.27744 5.60815 4.27098C5.49265 4.26528 5.36085 4.26414 5.22865 4.26414C5.09646 4.26414 4.88218 4.31352 4.70061 4.51182C4.51904 4.7101 4.00771 5.18913 4.00771 6.16314C4.00771 7.13715 4.71696 8.07889 4.8161 8.21109C4.91524 8.34329 6.21212 10.3426 8.19776 11.2004C8.66998 11.4043 9.03882 11.5263 9.32638 11.6175C9.8005 11.7683 10.232 11.747 10.5731 11.6961C10.9534 11.6391 11.7443 11.2171 11.9092 10.7547C12.074 10.2924 12.074 9.89582 12.0247 9.81339C11.9753 9.73096 11.8431 9.68119 11.6452 9.58206L11.6455 9.5813Z"
                                    fill="#25D366"
                                />
                            </svg>
                        </a>
                    </div>
                </div>
            </div>
        </nav>
    )
}

export default NavBar
