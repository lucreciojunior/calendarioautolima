import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './styles.css'
import Layout from './components/Layout'
import Session from './auth/Session'
import Dashboard from './pages/Dashboard'
import Employees from './pages/Employees'
import Calendar from './pages/Calendar'
import Reports from './pages/Reports'
import SettingsPage from './pages/Settings'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Session>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="equipe" element={<Employees />} />
            <Route path="calendario" element={<Calendar />} />
            <Route path="relatorios" element={<Reports />} />
            <Route path="configuracoes" element={<SettingsPage />} />
            <Route path="*" element={<p>Página não encontrada.</p>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </Session>
  </StrictMode>,
)
