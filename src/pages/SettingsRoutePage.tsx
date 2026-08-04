import { lazy, Suspense } from 'react'
import GlobalTopBar from '../components/layout/GlobalTopBar'

const SettingsPage = lazy(() => import('../components/settings/SettingsPage'))

export default function SettingsRoutePage() {
  return (
    <div className="min-h-screen bg-bg-base">
      <GlobalTopBar />
      <Suspense fallback={<div className="p-6 text-sm text-text-muted">设置加载中…</div>}>
        <SettingsPage />
      </Suspense>
    </div>
  )
}
