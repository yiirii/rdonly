import type { Transition } from 'framer-motion'
export const settle: Transition = { type: 'spring', stiffness: 420, damping: 26, mass: 0.8 }
export const sheet: Transition = { type: 'spring', stiffness: 380, damping: 36 }
/** Type colours are CSS variables, so the colours you pick in Settings apply everywhere at once. */
export const TAG_COLOURS = { novel: 'var(--tag-novel)', manga: 'var(--tag-manga)', webtoon: 'var(--tag-webtoon)', comic: 'var(--tag-comic)', document: 'var(--tag-document)' } as const
export const TAG_LABELS = { novel: 'Novel', manga: 'Manga', webtoon: 'Webtoon', comic: 'Comic', document: 'Document' } as const
