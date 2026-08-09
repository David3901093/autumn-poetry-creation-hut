import { Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import WorkspacePage from './pages/WorkspacePage'
import SettingsRoutePage from './pages/SettingsRoutePage'
import EssayWorkspacePage from './pages/EssayWorkspacePage'
import InspirationPage from './pages/InspirationPage'
import GuwenPage from './pages/GuwenPage'
import HelpPanel from './components/system/HelpPanel'
import AgentAssistant from './components/agent/AgentAssistant'
import AmbientCanvas from './components/effects/AmbientCanvas'

export default function App() {
  return (
    <>
      {/* 全局氛围粒子层：fixed 在内容之下，pointer-events:none 不挡交互 */}
      <AmbientCanvas />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/settings" element={<SettingsRoutePage />} />
        <Route path="/workspace/:projectId" element={<WorkspacePage />} />
        <Route path="/essay/:workId" element={<EssayWorkspacePage />} />
        <Route path="/inspiration" element={<InspirationPage />} />
        <Route path="/help" element={<HelpPanel />} />
        <Route path="/guwen" element={<GuwenPage />} />
      </Routes>
      <AgentAssistant />
    </>
  )
}
