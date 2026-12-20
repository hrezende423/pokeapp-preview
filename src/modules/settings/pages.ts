import { createElement, lazy, Suspense, type ComponentType } from 'react'

/**
 * Settings is a page with no nav entry: the account menu opens it (U-1).
 * Same registry shape as collection/pages.ts, so findPage resolves it.
 */
export const SETTINGS_PAGES = [{ id: 'settings', label: 'Settings' }] as const

export type SettingsPageId = (typeof SETTINGS_PAGES)[number]['id']

const Page = lazy(() => import('./SettingsPage').then((m) => ({ default: m.SettingsPage })))

function SettingsLazy() {
  return createElement(Suspense, { fallback: createElement('p', null, 'Loading…') }, createElement(Page))
}

export function findSettingsPage(
  id: string,
): { id: SettingsPageId; label: string; Component: ComponentType } | undefined {
  const page = SETTINGS_PAGES.find((p) => p.id === id)
  return page ? { id: page.id, label: page.label, Component: SettingsLazy } : undefined
}
