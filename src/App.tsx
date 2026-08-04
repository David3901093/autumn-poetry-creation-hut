import { Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import WorkspacePage from './pages/WorkspacePage'
import SettingsRoutePage from './pages/SettingsRoutePage'
import EssayWorkspacePage from './pages/EssayWorkspacePage'
import InspirationPage from './pages/InspirationPage'
import GuwenPage from './pages/GuwenPage'
import AgentAssistant from './components/agent/AgentAssistant'

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/settings" element={<SettingsRoutePage />} />
        <Route path="/workspace/:projectId" element={<WorkspacePage />} />
        <Route path="/essay/:workId" element={<EssayWorkspacePage />} />
        <Route path="/inspiration" element={<InspirationPage />} />
        <Route path="/guwen" element={<GuwenPage />} />
      </Routes>
      <AgentAssistant />
    </>
  )
}
