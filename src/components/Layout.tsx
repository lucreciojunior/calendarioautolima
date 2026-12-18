import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/Session'
import { useApp } from '../state/AppContext'

const items = [
  ['/', '🏠', 'Início'],
  ['/calendario', '📅', 'Calendário'],
  ['/equipe', '👷', 'Equipe'],
  ['/relatorios', '📄', 'Relatórios'],
  ['/configuracoes', '⚙️', 'Configurações'],
] as const

export function useTheme() {
  const [theme, setTheme] = useState<string>(() => document.documentElement.dataset.theme ?? 'light')
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('autolima:theme', theme)
    } catch {
      /* ignora */
    }
  }, [theme])
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))] as const
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [theme, toggle] = useTheme()
  const loc = useLocation()
  const { saved } = useApp()
  const auth = useAuth()
  const hora = saved.at?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const onde = saved.target === 'banco' ? 'no banco' : 'neste navegador'
  useEffect(() => setOpen(false), [loc.pathname])
  const toggleBtn = (
    <button className="theme-btn" onClick={toggle} aria-label="Alternar tema escuro" title="Alternar tema">
      {theme === 'dark' ? '☀' : '🌙'}
      <span className="theme-label">{theme === 'dark' ? ' Claro' : ' Escuro'}</span>
    </button>
  )
  return (
    <div className="layout">
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <img className="brand-logo" src="/logo-marca.png" alt="Auto Lima Peças e Serviços" />
          <span className="brand-name">Calendário</span>
        </div>
        <nav className="nav">
          {items.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <span>{icon}</span> {label}
            </NavLink>
          ))}
        </nav>
        <div className="spacer" />
        <p className={`save-note ${saved.error ? 'err' : ''}`} role="status">
          {saved.error
            ? `⚠ Não salvo: ${saved.error} Tentando de novo…`
            : saved.pending
              ? '⏳ Salvando…'
              : hora
                ? `💾 Salvo ${onde} às ${hora}`
                : `💾 Dados salvos ${onde}`}
        </p>
        {auth && (
          <div className="user-box">
            <span>👤 {auth.user.username}</span>
            <button className="small" onClick={() => confirm('Sair do sistema?') && auth.signOut()}>Sair</button>
          </div>
        )}
        {toggleBtn}
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)} aria-label="Abrir menu">☰</button>
          <img className="topbar-logo" src="/logo-marca.png" alt="Auto Lima" />
          {toggleBtn}
        </header>
        <main className="content">
          {auth?.user.must_change && (
            <div className="alert danger">
              🔒 Você está usando a senha inicial. <Link to="/configuracoes">Troque a senha em Configurações</Link>.
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
