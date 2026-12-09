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
  MessageBar,
  MessageBarBody,
  Skeleton,
  SkeletonItem,
  Textarea,
  Title1,
  webLightTheme,
} from '@fluentui/react-components'
import {
  AddRegular,
  CalendarRegular,
  CheckmarkRegular,
  DismissRegular,
  GridRegular,
  HomeRegular,
  MailRegular,
  MoreHorizontalRegular,
  NavigationRegular,
  PersonRegular,
  SearchRegular,
  SettingsRegular,
  SparkleRegular,
  TimerRegular,
} from '@fluentui/react-icons'
import { api } from './api'
import { getPreviewState, setPreviewState } from './api/previewState'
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
  { icon: <PersonRegular />, label: 'Team', route: 'team' },
  { icon: <MailRegular />, label: 'Chat', route: 'chat' },
  { icon: <MailRegular />, label: 'Reports', route: 'reports' },
]

function getViewFromHash() {
  const route = window.location.hash.replace('#', '')
  return ['overview', 'tasks', 'team', 'chat', 'reports'].includes(route) ? route : 'overview'
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T12:00:00`))
}

function TaskCard({ task }) {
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
        <Button icon={<MoreHorizontalRegular />} appearance="subtle" aria-label={`More options for ${task.title}`} />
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

function App() {
  const previewState = getPreviewState()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(previewState === 'loading')
  const [loadError, setLoadError] = useState(previewState === 'error' ? 'A simulated demo state error occurred.' : '')
  const [activeStatus, setActiveStatus] = useState('operational')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', status: 'To do', priority: 'Medium', dueDate: '' })
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [activeView, setActiveView] = useState(getViewFromHash)
  const [messages, setMessages] = useState([])
  const [chatText, setChatText] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState('')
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
      setLoadError('The demo task list could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (previewState === 'loading' || previewState === 'error') return
    let cancelled = false
    api.listTasks().then((result) => {
      if (!cancelled) setTasks(result || [])
    }).catch(() => {
      if (!cancelled) setLoadError('The demo task list could not be loaded.')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [previewState])

  useEffect(() => {
    if (activeView !== 'chat') return
    let cancelled = false
    setChatLoading(true)
    setChatError('')
    api.listMessages().then((result) => {
      if (!cancelled) setMessages(result || [])
    }).catch((error) => {
      if (!cancelled) setChatError(error.message || 'Chat could not be loaded.')
    }).finally(() => {
      if (!cancelled) setChatLoading(false)
    })
    return () => { cancelled = true }
  }, [activeView, previewState])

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
      setForm({ title: '', description: '', status: 'To do', priority: 'Medium', dueDate: '' })
      setErrors({})
      setNotice('Task added to your local demo list')
      closeForm()
    } catch {
      setNotice('The demo task could not be added.')
    }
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
          <a className={activeView === 'team' ? 'topnav__active' : ''} href="#team">Team</a>
        </nav>
        <div className="topbar__actions">
          <label className="search">
            <SearchRegular />
            <span className="sr-only">Search tasks</span>
            <input type="search" placeholder="Search" />
          </label>
          <Button icon={<SettingsRegular />} appearance="subtle" aria-label="Notifications" />
          <Avatar name="Alex Morgan" initials="AM" color="brand" />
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
        <div className="sidebar__footer">
          <Avatar name="Alex Morgan" initials="AM" size={32} />
          <div><strong>Alex Morgan</strong><small>Product team</small></div>
        </div>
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

        <section id="tasks" className="tasks-section">
          <div className="section-heading">
            <h2>Priority tasks</h2>
            <Button appearance="transparent" onClick={resetTasks}>Reset demo</Button>
          </div>
          {loading ? (
            <div className="task-grid" aria-label="Loading tasks">
              {[1, 2, 3].map((item) => <Card key={item} appearance="outline" className="task-card"><Skeleton><SkeletonItem size={16} /><SkeletonItem size={48} /><SkeletonItem size={24} /></Skeleton></Card>)}
            </div>
          ) : loadError || previewState === 'error' ? (
            <MessageBar intent="error"><MessageBarBody>{loadError || 'A simulated demo state error occurred.'}</MessageBarBody><Button appearance="secondary" onClick={loadTasks}>Retry</Button></MessageBar>
          ) : tasks.length ? (
            <div className="task-grid">{tasks.map((task) => <TaskCard key={task.id} task={task} />)}</div>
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
            ) : tasks.length ? (
              <div className="task-grid">{tasks.map((task) => <TaskCard key={task.id} task={task} />)}</div>
            ) : (
              <Card className="empty-state" appearance="outline"><CheckmarkRegular /><h3>No tasks yet</h3><p>Create a task to get started.</p><Button appearance="primary" onClick={openForm}>Create task</Button></Card>
            )}
          </section>
        )}

        {activeView === 'team' && (
          <section className="workspace-page">
            <div className="page-heading">
              <div><p className="eyebrow">WORKSPACE</p><Title1 as="h1">Team</Title1><p>People collaborating in this demo workspace.</p></div>
              <Button appearance="primary" icon={<AddRegular />}>Invite member</Button>
            </div>
            <div className="team-grid">
              {[
                ['Alex Morgan', 'AM', 'Product lead', '6 tasks'],
                ['Jordan Lee', 'JL', 'Designer', '4 tasks'],
                ['Sam Rivera', 'SR', 'Engineer', '5 tasks'],
              ].map(([name, initials, role, workload]) => (
                <Card key={name} appearance="outline" className="team-card">
                  <Avatar name={name} initials={initials} size={48} color="brand" />
                  <div><h3>{name}</h3><p>{role}</p></div>
                  <Badge appearance="tint">{workload}</Badge>
                </Card>
              ))}
            </div>
          </section>
        )}

        {activeView === 'chat' && (
          <section className="workspace-page chat-page">
            <div className="page-heading">
              <div><p className="eyebrow">WORKSPACE</p><Title1 as="h1">Team chat</Title1><p>Persistent conversation for the PulseWorks workspace.</p></div>
            </div>
            {chatLoading ? (
              <Card appearance="outline" className="chat-list"><Skeleton><SkeletonItem size={32} /><SkeletonItem size={32} /><SkeletonItem size={32} /></Skeleton></Card>
            ) : chatError ? (
              <MessageBar intent="error"><MessageBarBody>{chatError}</MessageBarBody><Button appearance="secondary" onClick={() => setActiveView('chat')}>Retry</Button></MessageBar>
            ) : messages.length ? (
              <Card appearance="outline" className="chat-list">
                {messages.map((message) => (
                  <article className="chat-message" key={message.id}>
                    <Avatar name={message.sender.name} initials={message.sender.name.split(' ').map((part) => part[0]).join('')} size={32} />
                    <div><strong>{message.sender.name}</strong><time>{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time><p>{message.message}</p></div>
                  </article>
                ))}
              </Card>
            ) : (
              <Card className="empty-state" appearance="outline"><MailRegular /><h3>No messages yet</h3><p>Start the workspace conversation.</p></Card>
            )}
            <form className="chat-compose" onSubmit={async (event) => {
              event.preventDefault()
              if (!chatText.trim()) return
              try {
                const message = await api.sendMessage(chatText.trim())
                setMessages((current) => [...current, message])
                setChatText('')
              } catch (error) {
                setChatError(error.message || 'Message could not be sent.')
              }
            }}>
              <Field label="Message"><Textarea id="chat-message" value={chatText} onChange={(event) => setChatText(event.target.value)} rows={3} /></Field>
              <Button appearance="primary" type="submit" disabled={!chatText.trim()}>Send message</Button>
            </form>
          </section>
        )}

        {activeView === 'reports' && (
          <section className="workspace-page">
            <div className="page-heading">
              <div><p className="eyebrow">WORKSPACE</p><Title1 as="h1">Reports</Title1><p>A local overview of demo task activity.</p></div>
            </div>
            <div className="summary">
              <Card appearance="outline"><span className="summary__icon summary__icon--blue"><GridRegular /></span><div><strong>{counts.total}</strong><p>Total tasks</p></div></Card>
              <Card appearance="outline"><span className="summary__icon summary__icon--amber"><TimerRegular /></span><div><strong>{counts.progress}</strong><p>In progress</p></div></Card>
              <Card appearance="outline"><span className="summary__icon summary__icon--green"><CheckmarkRegular /></span><div><strong>{counts.done}</strong><p>Completed</p></div></Card>
            </div>
            <Card appearance="outline" className="report-card">
              <h2>Task completion</h2>
              <p>{counts.done} of {counts.total} demo tasks are complete.</p>
              <div className="report-bar"><span style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }} /></div>
            </Card>
          </section>
        )}
      </main>

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && closeForm()}>
          <section className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
            <header>
              <div><p className="eyebrow">LOCAL DEMO</p><h2 id="task-modal-title">Create a new task</h2></div>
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

              <footer>
                <Button appearance="secondary" type="button" onClick={closeForm}>Cancel</Button>
                <Button appearance="primary" type="submit">Create task</Button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {import.meta.env.DEV && (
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
