import { useEffect, useRef, useState } from 'react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  CardPreview,
  Field,
  FluentProvider,
  Input,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  MessageBar,
  MessageBarBody,
  Skeleton,
  SkeletonItem,
  Textarea,
  Title1,
  webLightTheme,
} from '@fluentui/react-components'
import {
  AlertRegular,
  AddRegular,
  CalendarRegular,
  ChartMultipleRegular,
  CheckmarkRegular,
  DismissRegular,
  GridRegular,
  HomeRegular,
  MoreHorizontalRegular,
  NavigationRegular,
  SearchRegular,
  SettingsRegular,
  SparkleRegular,
  TimerRegular,
} from '@fluentui/react-icons'
import { api } from './api'
import LiveWorkspace from './LiveWorkspace'
import { normalizeExternalTask } from './api/externalClient'
import { getPreviewState, setPreviewState } from './api/previewState'
import { disconnectRealtime } from './api/realtime'
import { taskSchema } from './taskSchema'
import './App.css'

const statusModel = {
  operational: { label: 'Demo systems nominal', detail: 'All simulated services are responsive', tone: 'success' },
  updating: { label: 'Demo update in progress', detail: 'Sample status is changing; no live monitoring', tone: 'info' },
  attention: { label: 'Demo attention needed', detail: 'A simulated issue is being shown for review', tone: 'warning' },
}

const navItems = [
  { icon: <GridRegular />, label: 'Overview', route: 'overview' },
  { icon: <CheckmarkRegular />, label: 'My tasks', route: 'tasks' },
  { icon: <ChartMultipleRegular />, label: 'Analytics', route: 'analytics' },
  { icon: <AlertRegular />, label: 'Recent activities', route: 'activity' },
  { icon: <SettingsRegular />, label: 'Settings', route: 'settings' },
]

function getViewFromHash() {
  const route = window.location.hash.replace('#', '')
  return ['overview', 'tasks', 'analytics', 'activity', 'settings'].includes(route) ? route : 'overview'
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T12:00:00`))
}

function TaskCard({ task, onDelete }) {
  const [summary, setSummary] = useState('')
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryError, setSummaryError] = useState('')

  async function summarizeTask() {
    setSummaryLoading(true)
    setSummaryError('')
    try {
      const result = await api.summarizeTask(task.id)
      setSummary(result.summary)
    } catch (error) {
      setSummaryError(error.message || 'Could not summarize this task.')
    } finally {
      setSummaryLoading(false)
    }
  }

  return (
    <Card className="task-card" appearance="outline">
      <CardPreview className="task-card__top">
        <Badge appearance="tint" color={task.priority === 'High' ? 'danger' : task.priority === 'Medium' ? 'warning' : 'informative'}>
          {task.priority}
        </Badge>
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <Button icon={<MoreHorizontalRegular />} appearance="subtle" aria-label={`More options for ${task.title}`} />
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem onClick={() => onDelete?.(task)}>Delete task</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </CardPreview>
      <CardHeader header={<Title1 as="h3">{task.title}</Title1>} />
      <p>{task.description}</p>
      {summary && <div className="task-summary" role="status"><SparkleRegular /><span><strong>AI summary</strong>{summary}</span></div>}
      {summaryError && <p className="task-summary-error" role="alert">{summaryError}</p>}
      <div className="task-card__actions">
        <Button appearance="subtle" icon={<SparkleRegular />} onClick={summarizeTask} disabled={summaryLoading}>
          {summaryLoading ? 'Summarizing...' : summary ? 'Summarize again' : 'Auto-summarize'}
        </Button>
      </div>
      <footer>
        <span className={`status status--${task.status.toLowerCase().replaceAll(' ', '-')}`}><i />{task.status}</span>
        <span className="due"><CalendarRegular />{formatDate(task.dueDate)}</span>
      </footer>
    </Card>
  )
}

function DocumentQaPanel({ api }) {
  const [documents, setDocuments] = useState([])
  const [file, setFile] = useState(null)
  const [documentId, setDocumentId] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { api.listDocuments?.().then(setDocuments).catch(() => {}) }, [api])
  async function upload() {
    if (!file) return
    setBusy(true); setError('')
    try { const document = await api.uploadDocument(file); setDocuments((current) => [document, ...current]); setDocumentId(document.id); setFile(null) } catch (uploadError) { setError(uploadError.message || 'Could not index the document.') } finally { setBusy(false) }
  }
  async function ask(event) {
    event.preventDefault(); if (!question.trim()) return
    setBusy(true); setError('')
    try { setAnswer(await api.askDocument(question, documentId || undefined)) } catch (askError) { setError(askError.message || 'Could not answer the document question.') } finally { setBusy(false) }
  }
  return <Card appearance="outline" className="document-qa-panel">
    <div className="section-heading"><div><h2>Ask your documents</h2><p>Upload a document, then ask questions grounded in its contents.</p></div><SparkleRegular /></div>
    <div className="document-qa-upload"><Input type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" onChange={(event) => setFile(event.target.files?.[0] || null)} /><Button appearance="secondary" onClick={upload} disabled={!file || busy}>{busy ? 'Indexing...' : 'Upload & index'}</Button></div>
    {documents.length > 0 && <Field label="Document"><select value={documentId} onChange={(event) => setDocumentId(event.target.value)}><option value="">All indexed documents</option>{documents.filter((document) => document.status === 'ready').map((document) => <option value={document.id} key={document.id}>{document.filename}</option>)}</select></Field>}
    <form onSubmit={ask} className="document-qa-form"><Textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What does this document say about...?" rows={3} /><Button appearance="primary" type="submit" disabled={!question.trim() || busy}>Ask question</Button></form>
    {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
    {answer && <div className="document-answer"><strong>Answer</strong><p>{answer.answer}</p>{answer.sources.length > 0 && <small>Based on {answer.sources.length} document excerpts.</small>}</div>}
  </Card>
}

function App() {
  const previewState = api.mode === 'demo' ? getPreviewState() : 'data'
  const [currentUser, setCurrentUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(api.mode === 'external')
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(previewState === 'loading')
  const [loadError, setLoadError] = useState(previewState === 'error' ? 'A simulated demo state error occurred.' : '')
  const [activeStatus, setActiveStatus] = useState('operational')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', status: 'To do', priority: 'Medium', dueDate: '', assigneeEmail: '' })
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [unreadActivity, setUnreadActivity] = useState(0)
  const [activeView, setActiveView] = useState(getViewFromHash)
  const titleRef = useRef(null)
  async function loadTasks() {
    setLoadError('')
    if (previewState === 'loading') {
      setLoading(true)
      setTasks([])
      return
    }

    setLoading(true)
    try {
      const result = await api.listTasks()
      setTasks(result || [])
    } catch {
      setLoadError(api.mode === 'demo' ? 'The demo task list could not be loaded.' : 'The task list could not be loaded. Check the API connection.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (api.mode !== 'external') {
      setAuthLoading(false)
      return
    }

    api.getCurrentUser()
      .then(setCurrentUser)
      .catch(() => setCurrentUser(null))
      .finally(() => setAuthLoading(false))
  }, [])

  useEffect(() => {
    if (previewState === 'loading' || previewState === 'error') return
    if (api.mode === 'external' && !currentUser) return

    let cancelled = false
    setLoading(true)
    setLoadError('')
    api.listTasks().then((result) => {
      if (!cancelled) setTasks(result || [])
    }).catch((error) => {
      if (!cancelled) setLoadError(api.mode === 'demo' ? 'The demo task list could not be loaded.' : error.message || 'The task list could not be loaded. Check the API connection.')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [previewState, currentUser, api.mode])

  useEffect(() => {
    if (api.mode !== 'external' || !currentUser) return undefined

    let socket
    let active = true
    api.connectRealtime().then((connection) => {
      if (!active) {
        connection.disconnect()
        return
      }
      socket = connection
      const mergeApiTasks = (incoming = []) => {
        setTasks((current) => {
          const byId = new Map([...current, ...incoming].map((task) => [task.id, task]))
          return [...byId.values()].sort((left, right) => right.dueDate.localeCompare(left.dueDate))
        })
      }
      const refreshTasks = () => {
        api.listTasks().then(mergeApiTasks).catch((error) => {
          setLoadError(error.message || 'The task list could not be updated.')
        })
      }
      const reconcile = () => refreshTasks()
      connection.on('connect', reconcile)
      connection.on('activity:new', refreshTasks)
      connection.on('task:new', (event) => {
        if (!event?.task) return refreshTasks()
        const incomingTask = normalizeExternalTask(event.task)
        setTasks((current) => {
          const byId = new Map([...current, incomingTask].map((task) => [task.id, task]))
          return [...byId.values()].sort((left, right) => right.dueDate.localeCompare(left.dueDate))
        })
      })
      connection.on('task:updated', (event) => {
        if (!event?.task) return refreshTasks()
        const incomingTask = normalizeExternalTask(event.task)
        setTasks((current) => {
          const byId = new Map([...current, incomingTask].map((task) => [task.id, task]))
          return [...byId.values()].sort((left, right) => right.dueDate.localeCompare(left.dueDate))
        })
      })
      connection.on('task:deleted', (event) => {
        if (!event?.id) return refreshTasks()
        setTasks((current) => current.filter((task) => task.id !== event.id))
      })
    }).catch(() => {})

    return () => {
      active = false
      socket?.off('connect')
      socket?.off('activity:new')
      socket?.off('task:new')
      socket?.off('task:updated')
      socket?.off('task:deleted')
    }
  }, [api.mode, currentUser])

  useEffect(() => {
    if (!accountMenuOpen) return undefined
    const closeAccountMenu = (event) => {
      if (!(event.target instanceof Element) || !event.target.closest('.account-menu')) {
        setAccountMenuOpen(false)
      }
    }
    const closeWithEscape = (event) => {
      if (event.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeAccountMenu)
    document.addEventListener('keydown', closeWithEscape)
    return () => {
      document.removeEventListener('pointerdown', closeAccountMenu)
      document.removeEventListener('keydown', closeWithEscape)
    }
  }, [accountMenuOpen])

  useEffect(() => {
    const syncView = () => setActiveView(getViewFromHash())
    window.addEventListener('hashchange', syncView)
    return () => window.removeEventListener('hashchange', syncView)
  }, [])

  const banner = statusModel[activeStatus]

  function openForm() {
    setFormOpen(true)
    setNotice('')
    window.setTimeout(() => titleRef.current?.focus(), 0)
  }

  function closeForm() {
    setFormOpen(false)
    setErrors({})
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const parsed = taskSchema.safeParse(form)
    if (!parsed.success) {
      const nextErrors = {}
      parsed.error.issues.forEach((issue) => { nextErrors[issue.path[0]] = issue.message })
      setErrors(nextErrors)
      document.querySelector(`[name="${Object.keys(nextErrors)[0]}"]`)?.focus()
      return
    }

    try {
      const task = await api.createTask(parsed.data)
      setTasks((current) => [task, ...current])
      setForm({ title: '', description: '', status: 'To do', priority: 'Medium', dueDate: '', assigneeEmail: '' })
      setErrors({})
      setNotice(api.mode === 'demo' ? 'Task added to your local demo list' : 'Task added to your workspace')
      closeForm()
    } catch (error) {
      const message = error?.message || ''
      if (api.mode === 'external' && message.includes('No registered account')) {
        setErrors((current) => ({ ...current, assigneeEmail: message }))
        setNotice('')
      } else {
        setNotice(api.mode === 'demo' ? 'The demo task could not be added.' : message || 'The task could not be added. Check the API connection.')
      }
    }
  }

  async function handleAuthSubmit(event) {
    event.preventDefault()
    setAuthError('')
    try {
      const user = api.mode === 'demo'
        ? {
            name: authMode === 'register' ? authForm.name : authForm.email.split('@')[0],
            email: authForm.email,
            role: 'member',
          }
        : authMode === 'register'
          ? await api.register(authForm)
          : await api.login({ email: authForm.email, password: authForm.password })
      setCurrentUser(user)
      setAuthForm((current) => ({ ...current, password: '' }))
    } catch (error) {
      setAuthError(error.message || 'Authentication failed.')
    }
  }

  async function handleLogout() {
    try {
      if (api.mode === 'external') await api.logout()
    } catch (error) {
      setNotice(error.message || 'You could not be logged out. Please try again.')
    } finally {
      disconnectRealtime()
      setCurrentUser(null)
      setAuthMode('login')
      setAuthForm({ name: '', email: '', password: '' })
    }
  }

  async function handleDeleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return
    try {
      await api.deleteTask(task.id)
      setTasks((current) => current.filter((item) => item.id !== task.id))
      setNotice('Task deleted')
    } catch (error) {
      setNotice(error.message || 'The task could not be deleted.')
    }
  }

  function openSettings() {
    setAccountMenuOpen(false)
    setActiveView('settings')
    window.location.hash = '#settings'
  }

  async function resetTasks() {
    setLoading(true)
    setLoadError('')
    try {
      setTasks(await api.resetTasks())
      setNotice('Demo tasks restored')
    } catch {
      setLoadError('The demo task list could not be reset.')
    } finally {
      setLoading(false)
    }
  }

  if (authLoading) {
    return (
      <FluentProvider theme={webLightTheme} className="app-shell">
        <main className="main"><Card appearance="outline" className="page-empty">Checking your session...</Card></main>
      </FluentProvider>
    )
  }

  if (!currentUser) {
    return (
      <FluentProvider theme={webLightTheme} className="app-shell">
        <main className="main">
          <Card appearance="outline" className="settings-panel" style={{ maxWidth: 420, margin: '10vh auto' }}>
            <h1>PulseWorks</h1>
            <div className="form-row">
              <Button appearance={authMode === 'login' ? 'primary' : 'secondary'} onClick={() => setAuthMode('login')}>Login</Button>
              <Button appearance={authMode === 'register' ? 'primary' : 'secondary'} onClick={() => setAuthMode('register')}>Register</Button>
            </div>
            <form onSubmit={handleAuthSubmit}>
              {authMode === 'register' && <Field label="Name"><Input value={authForm.name} onChange={(event) => setAuthForm((value) => ({ ...value, name: event.target.value }))} required /></Field>}
              <Field label="Email"><Input type="email" value={authForm.email} onChange={(event) => setAuthForm((value) => ({ ...value, email: event.target.value }))} required /></Field>
              <Field label="Password"><Input type="password" value={authForm.password} onChange={(event) => setAuthForm((value) => ({ ...value, password: event.target.value }))} required /></Field>
              {authError && <MessageBar intent="error"><MessageBarBody>{authError}</MessageBarBody></MessageBar>}
              <Button appearance="primary" type="submit">{authMode === 'login' ? 'Login' : 'Create account'}</Button>
            </form>
          </Card>
        </main>
      </FluentProvider>
    )
  }

  const counts = {
    total: tasks.length,
    progress: tasks.filter((task) => task.status === 'In progress').length,
    done: tasks.filter((task) => task.status === 'Done').length,
  }

  return (
    <FluentProvider theme={webLightTheme} className="app-shell">
      <header className="topbar">
        <Button icon={<NavigationRegular />} appearance="subtle" className="menu-button" aria-label="Toggle navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)} />
        <a className="brand" href="#overview" aria-label="PulseWorks dashboard">
          <span className="brand-mark"><i /><i /><i /></span>
          <span>PulseWorks</span>
        </a>
        <nav className="topnav" aria-label="Primary">
          <a className={activeView === 'overview' ? 'topnav__active' : ''} href="#overview">Dashboard</a>
          <a className={activeView === 'tasks' ? 'topnav__active' : ''} href="#tasks">Tasks</a>
          <a className={activeView === 'analytics' ? 'topnav__active' : ''} href="#analytics">Analytics</a>
          <a className={activeView === 'activity' ? 'topnav__active' : ''} href="#activity">Recent activities</a>
        </nav>
        <div className="topbar__actions">
          <label className="search">
            <SearchRegular />
            <span className="sr-only">Search tasks</span>
            <input type="search" placeholder="Search" />
          </label>
          {api.mode === 'external' && <Button className="notification-button" icon={<AlertRegular />} appearance="subtle" aria-label={unreadActivity ? `${unreadActivity} unread activity notifications` : 'Activity notifications'} onClick={() => { window.location.hash = '#activity' }}>{unreadActivity > 0 && <span>{unreadActivity > 99 ? '99+' : unreadActivity}</span>}</Button>}
          <Button icon={<SettingsRegular />} appearance="subtle" aria-label="Settings" onClick={openSettings} />
          <div className="account-menu">
            <button
              type="button"
              className="profile-menu-trigger"
              aria-label="Open account menu"
              aria-expanded={accountMenuOpen}
              onClick={() => setAccountMenuOpen((open) => !open)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setAccountMenuOpen((open) => !open)
                }
              }}
            >
              <Avatar name={currentUser?.name || 'Alex Morgan'} initials={currentUser?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AM'} color="brand" />
            </button>
            {accountMenuOpen && (
              <div className="account-menu__popover" role="menu">
                <div className="profile-menu__identity">
                  <strong>{currentUser?.name || 'Alex Morgan'}</strong>
                  <small>{currentUser?.role || 'Member'}</small>
                </div>
                <button type="button" role="menuitem" onClick={openSettings}>
                  <SettingsRegular /> Account settings
                </button>
                <button type="button" role="menuitem" onClick={() => { setAccountMenuOpen(false); handleLogout() }}>
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <aside className={`sidebar ${sidebarOpen ? 'sidebar--open' : ''}`} aria-label="Workspace navigation">
        <div className="workspace">
          <span className="workspace__mark">PW</span>
          <div><strong>PulseWorks</strong><small>Workspace</small></div>
          <span className="workspace__chevron">⌄</span>
        </div>
        <nav>
          {navItems.map((item) => (
            <a
              className={`sidebar-link ${activeView === item.route ? 'sidebar-link--active' : ''}`}
              href={`#${item.route}`}
              key={item.label}
              onClick={() => setSidebarOpen(false)}
            >
              {item.icon}<span>{item.label}</span>
              {item.label === 'My tasks' && <b>{tasks.length}</b>}
            </a>
          ))}
        </nav>
        <button type="button" className="sidebar__footer profile-footer-button" onClick={openSettings} aria-label="Open profile settings">
          <Avatar name={currentUser?.name || 'Alex Morgan'} initials={currentUser?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AM'} size={32} />
          <div><strong>{currentUser?.name || 'Alex Morgan'}</strong><small>{currentUser?.role || 'Member'}</small></div>
        </button>
      </aside>
      {sidebarOpen && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}

      <main className="main">
        {activeView === 'overview' && (
        <>
        <Card className={`status-banner status-banner--${banner.tone}`} appearance="outline">
          <div className="status-banner__icon"><span /></div>
          <div><strong>{banner.label}</strong><small>{banner.detail}</small></div>
          <label>
            <span className="sr-only">Demo system state</span>
            <select value={activeStatus} onChange={(event) => setActiveStatus(event.target.value)}>
              <option value="operational">Nominal</option>
              <option value="updating">Updating</option>
              <option value="attention">Attention</option>
            </select>
          </label>
        </Card>

        <section className="page-heading">
          <div>
            <p className="eyebrow">MONDAY, NOVEMBER 27</p>
            <Title1 as="h1">Good morning, Alex</Title1>
            <p>Here’s what’s happening across your workspace.</p>
          </div>
          <Button icon={<AddRegular />} appearance="primary" onClick={openForm}>Create task</Button>
        </section>

        {notice && <div className="notice" role="status">{notice}</div>}

        <section className="summary" aria-label="Task summary">
          <Card appearance="outline"><span className="summary__icon summary__icon--blue"><GridRegular /></span><div><strong>{counts.total}</strong><p>Total tasks</p></div></Card>
          <Card appearance="outline"><span className="summary__icon summary__icon--amber"><TimerRegular /></span><div><strong>{counts.progress}</strong><p>In progress</p></div></Card>
          <Card appearance="outline"><span className="summary__icon summary__icon--green"><CheckmarkRegular /></span><div><strong>{counts.done}</strong><p>Completed</p></div></Card>
        </section>

        <DocumentQaPanel api={api} />

        <section id="tasks" className="tasks-section">
          <div className="section-heading">
            <h2>Priority tasks</h2>
            {api.canReset && <Button appearance="transparent" onClick={resetTasks}>Reset demo</Button>}
          </div>
          {loading ? (
            <div className="task-grid" aria-label="Loading tasks">
              {[1, 2, 3].map((item) => <Card key={item} appearance="outline" className="task-card"><Skeleton><SkeletonItem size={16} /><SkeletonItem size={48} /><SkeletonItem size={24} /></Skeleton></Card>)}
            </div>
          ) : loadError || previewState === 'error' ? (
            <MessageBar intent="error"><MessageBarBody>{loadError || 'A simulated demo state error occurred.'}</MessageBarBody><Button appearance="secondary" onClick={loadTasks}>Retry</Button></MessageBar>
          ) : tasks.length ? (
            <div className="task-grid">{tasks.map((task) => <TaskCard key={task.id} task={task} onDelete={handleDeleteTask} />)}</div>
          ) : (
            <Card className="empty-state" appearance="outline"><HomeRegular /><h3>No tasks yet</h3><p>Create a task to add it to this local demo.</p><Button appearance="primary" onClick={openForm}>Create your first task</Button></Card>
          )}
        </section>
        </>
        )}

        {activeView === 'tasks' && (
          <section className="workspace-page">
            <div className="page-heading">
              <div>
                <p className="eyebrow">WORKSPACE</p>
                <Title1 as="h1">My tasks</Title1>
                <p>Review and manage the tasks assigned to you.</p>
              </div>
              <Button icon={<AddRegular />} appearance="primary" onClick={openForm}>Create task</Button>
            </div>
            {loading ? (
              <Card appearance="outline" className="page-empty"><Skeleton><SkeletonItem size={48} /><SkeletonItem size={48} /></Skeleton></Card>
            ) : loadError ? (
              <MessageBar intent="error"><MessageBarBody>{loadError}</MessageBarBody><Button appearance="secondary" onClick={loadTasks}>Retry</Button></MessageBar>
            ) : tasks.length ? (
              <div className="task-grid">{tasks.map((task) => <TaskCard key={task.id} task={task} onDelete={handleDeleteTask} />)}</div>
            ) : (
              <Card className="empty-state" appearance="outline"><CheckmarkRegular /><h3>No tasks yet</h3><p>Create a task to get started.</p><Button appearance="primary" onClick={openForm}>Create task</Button></Card>
            )}
          </section>
        )}

        {activeView === 'analytics' && (
          <section className="workspace-page">
            <div className="page-heading">
              <div><p className="eyebrow">WORKSPACE</p><Title1 as="h1">Analytics</Title1><p>Task progress across your workspace.</p></div>
            </div>
            <div className="summary">
              <Card appearance="outline"><span className="summary__icon summary__icon--blue"><GridRegular /></span><div><strong>{counts.total}</strong><p>Total tasks</p></div></Card>
              <Card appearance="outline"><span className="summary__icon summary__icon--amber"><TimerRegular /></span><div><strong>{counts.progress}</strong><p>In progress</p></div></Card>
              <Card appearance="outline"><span className="summary__icon summary__icon--green"><CheckmarkRegular /></span><div><strong>{counts.done}</strong><p>Completed</p></div></Card>
            </div>
            <section className="analytics-grid" aria-label="Task analytics">
              <Card appearance="outline" className="report-card">
                <h2>Task completion</h2>
                <p>{counts.done} of {counts.total} tasks are complete.</p>
                <div className="report-bar"><span style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }} /></div>
              </Card>
              <Card appearance="outline" className="report-card analytics-breakdown">
                <h2>By status</h2>
                <div><span>To do</span><strong>{tasks.filter((task) => task.status === 'To do').length}</strong></div>
                <div><span>In progress</span><strong>{counts.progress}</strong></div>
                <div><span>Done</span><strong>{counts.done}</strong></div>
              </Card>
            </section>
          </section>
        )}

        {activeView === 'settings' && (
          <section className="workspace-page">
            <div className="page-heading">
              <div><p className="eyebrow">WORKSPACE</p><Title1 as="h1">Settings</Title1><p>Workspace details and task data connection.</p></div>
            </div>
            <div className="settings-sections">
              <Card appearance="outline" className="settings-panel">
                <h2>Workspace</h2>
                <dl><div><dt>Name</dt><dd>PulseWorks</dd></div><div><dt>Signed in as</dt><dd>{currentUser?.name || 'Alex Morgan'} ({currentUser?.role || 'member'})</dd></div></dl>
              </Card>
              <Card appearance="outline" className="settings-panel">
                <h2>Task data</h2>
                <div className="connection-state">
                  <span className={`connection-state__dot connection-state__dot--${api.mode}`} />
                  <div>
                    <strong>{api.mode === 'demo' ? 'Demo data' : api.mode === 'external' ? 'External API configured' : 'External API not configured'}</strong>
                    <p>{api.mode === 'demo' ? 'Tasks are served from the local demo client.' : api.mode === 'external' ? 'Requests use the configured tasks API. Browser credentials are not sent.' : 'Set VITE_TASKS_API_URL and disable demo mode to connect a tasks API.'}</p>
                  </div>
                </div>
                <p className="settings-note">External task responses are validated before they appear in the workspace. Demo reset is available only in demo mode.</p>
              </Card>
            </div>
          </section>
        )}

        {activeView === 'activity' && api.mode === 'demo' && (
          <section className="workspace-page">
            <div className="page-heading">
              <div><p className="eyebrow">WORKSPACE</p><Title1 as="h1">Recent activities</Title1><p>Every task created in this workspace.</p></div>
            </div>
            {tasks.length ? (
              <div className="task-grid">{tasks.map((task) => <TaskCard key={task.id} task={task} onDelete={handleDeleteTask} />)}</div>
            ) : (
              <Card appearance="outline" className="empty-state"><HomeRegular /><h3>No recent tasks</h3><p>Create a task and it will appear here.</p></Card>
            )}
          </section>
        )}

        {api.mode === 'external' && currentUser && (
          <LiveWorkspace
            api={api}
            currentUser={currentUser}
            tasks={tasks}
            isVisible={activeView === 'activity'}
            onUnreadChange={setUnreadActivity}
          />
        )}
      </main>

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}>
          <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
            <header>
              <div><p className="eyebrow">{api.mode === 'demo' ? 'LOCAL DEMO' : 'WORKSPACE'}</p><h2 id="task-modal-title">Create a new task</h2></div>
              <Button icon={<DismissRegular />} appearance="subtle" aria-label="Close task form" onClick={closeForm} />
            </header>
            <form onSubmit={handleSubmit} noValidate>
              <Field label="Task title" required validationState={errors.title ? 'error' : 'none'} validationMessage={errors.title}>
                <Input ref={titleRef} id="title" name="title" value={form.title} onChange={updateField} />
              </Field>

              <Field label="Description" required validationState={errors.description ? 'error' : 'none'} validationMessage={errors.description}>
                <Textarea id="description" name="description" rows={4} value={form.description} onChange={updateField} />
              </Field>

              <div className="form-row">
                <Field label="Status" validationState={errors.status ? 'error' : 'none'} validationMessage={errors.status}>
                  <select id="status" name="status" value={form.status} onChange={updateField}>{['To do', 'In progress', 'Done'].map((value) => <option key={value}>{value}</option>)}</select>
                </Field>
                <Field label="Priority" validationState={errors.priority ? 'warning' : 'none'} validationMessage={errors.priority || 'Choose the urgency used by the demo'}>
                  <select id="priority" name="priority" value={form.priority} onChange={updateField}>{['Low', 'Medium', 'High'].map((value) => <option key={value}>{value}</option>)}</select>
                </Field>
              </div>

              <Field label="Due date" required validationState={errors.dueDate ? 'error' : 'none'} validationMessage={errors.dueDate}>
                <Input id="dueDate" name="dueDate" type="date" value={form.dueDate} onChange={updateField} />
              </Field>

              {api.mode === 'external' && (
                <Field label="Assign to email" validationState={errors.assigneeEmail ? 'error' : 'none'} validationMessage={errors.assigneeEmail || 'Enter the registered person’s email'}>
                  <Input id="assigneeEmail" name="assigneeEmail" type="email" value={form.assigneeEmail} onChange={updateField} placeholder="person@example.com" />
                </Field>
              )}

              <footer>
                <Button appearance="secondary" type="button" onClick={closeForm}>Cancel</Button>
                <Button appearance="primary" type="submit">Create task</Button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {import.meta.env.DEV && api.mode === 'demo' && (
        <div className="preview-switcher" role="group" aria-label="Mock data state">
          {['data', 'loading', 'empty', 'error'].map((state) => (
            <button key={state} type="button" className={previewState === state ? 'active' : ''} onClick={() => setPreviewState(state)}>{state}</button>
          ))}
        </div>
      )}
    </FluentProvider>
  )
}

export default App
