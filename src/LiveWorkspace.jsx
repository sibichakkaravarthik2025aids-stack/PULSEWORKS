import { useEffect, useRef, useState } from 'react'
import { Button, Card, Textarea } from '@fluentui/react-components'
import { SendRegular } from '@fluentui/react-icons'

function formatTime(value) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function describeActivity(activity) {
  const action = {
    'task.created': 'created',
    'task.updated': 'updated',
    'task.completed': 'completed',
    'task.deleted': 'deleted',
  }[activity.type]
  return <><strong>{activity.actor.name}</strong> {action} <strong>{activity.taskTitle}</strong></>
}

function mergeMessages(current, incoming, newestFirst = false) {
  const messagesById = new Map([...current, ...incoming].map((message) => [message.id, message]))
  return [...messagesById.values()]
    .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt))
    .slice(-100)
    .sort((left, right) => newestFirst ? new Date(right.createdAt) - new Date(left.createdAt) : new Date(left.createdAt) - new Date(right.createdAt))
}

export default function LiveWorkspace({ api, currentUser, tasks = [], isVisible, onUnreadChange }) {
  const [activities, setActivities] = useState([])
  const [messages, setMessages] = useState([])
  const [connection, setConnection] = useState('connecting')
  const [draft, setDraft] = useState('')
  const [chatError, setChatError] = useState('')
  const [sending, setSending] = useState(false)
  const socketRef = useRef(null)
  const isVisibleRef = useRef(isVisible)
  const messageEndRef = useRef(null)

  useEffect(() => {
    isVisibleRef.current = isVisible
    if (isVisible) onUnreadChange(0)
  }, [isVisible, onUnreadChange])

  useEffect(() => {
    let active = true
    let realtime
    api.connectRealtime().then((connection) => {
      if (!active) {
        connection.disconnect()
        return
      }
      realtime = connection
      socketRef.current = connection
      connection.on('connect', () => {
        setConnection('connected')
        api.listActivity().then((items) => {
          if (active) setActivities((current) => mergeMessages(current, items, true))
        }).catch(() => {})
        api.listChatMessages().then((items) => {
          if (active) setMessages((current) => mergeMessages(current, items))
        }).catch(() => {})
      })
      connection.on('disconnect', () => setConnection('disconnected'))
      connection.on('connect_error', () => setConnection('disconnected'))
      connection.on('activity:new', (activity) => {
        setActivities((current) => mergeMessages(current, [activity], true))
        if (isVisibleRef.current) onUnreadChange(0)
        else onUnreadChange((count) => count + 1)
      })
      connection.on('chat:new', (message) => {
        setMessages((current) => mergeMessages(current, [message]))
      })
    }).catch(() => setConnection('disconnected'))

    return () => {
      active = false
      realtime?.disconnect()
      socketRef.current = null
    }
  }, [api, currentUser, onUnreadChange])

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages])

  function sendMessage(event) {
    event.preventDefault()
    if (!socketRef.current?.connected || !draft.trim() || sending) return
    setSending(true)
    setChatError('')
    socketRef.current.emit('chat:send', { message: draft }, (result) => {
      setSending(false)
      if (!result?.ok) setChatError(result?.error || 'Message could not be sent.')
      else setDraft('')
    })
  }

  return (
    <section className="live-workspace-page" hidden={!isVisible} aria-label="Live workspace activity and chat">
      <div className="page-heading">
        <div><p className="eyebrow">LIVE WORKSPACE</p><h1>Activity & chat</h1><p>Recent task changes and messages from your workspace.</p></div>
        <span className={`realtime-status realtime-status--${connection}`}><i />{connection === 'connected' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'Reconnecting'}</span>
      </div>

      <div className="live-workspace-grid">
        <Card appearance="outline" className="live-panel activity-panel">
          <header className="live-panel__heading"><div><h2>Activity</h2><p>Task updates visible to your account</p></div><span>{activities.length}</span></header>
          <div className="activity-list" aria-live="polite">
            {tasks.length ? tasks.map((task) => (
              <article className="activity-item" key={`task-${task.id}`}>
                <span className="activity-item__marker activity-item__marker--created" />
                <div><p><strong>{task.title}</strong> created in the workspace</p><time>{task.status || 'Pending'}{task.priority ? ` - ${task.priority} priority` : ''}</time></div>
              </article>
            )) : null}
            {activities.length ? activities.map((activity) => (
              <article className="activity-item" key={activity.id}>
                <span className={`activity-item__marker activity-item__marker--${activity.type.split('.')[1]}`} />
                <div><p>{describeActivity(activity)}</p><time dateTime={activity.createdAt}>{formatTime(activity.createdAt)}</time></div>
              </article>
            )) : <p className="live-empty">No activity yet. Task changes will appear here.</p>}
          </div>
        </Card>

        <Card appearance="outline" className="live-panel chat-panel">
          <header className="live-panel__heading"><div><h2>Workspace chat</h2><p>Messages are shared with signed-in members</p></div><span>{messages.length}</span></header>
          <div className="chat-messages" aria-live="polite" aria-label="Workspace messages">
            {messages.length ? messages.map((message) => (
              <article className={`chat-message ${message.sender.id === currentUser?._id ? 'chat-message--own' : ''}`} key={message.id}>
                <div className="chat-message__meta"><strong>{message.sender.name}</strong><time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time></div>
                <p>{message.message}</p>
              </article>
            )) : <p className="live-empty">Start the conversation with your workspace.</p>}
            <div ref={messageEndRef} />
          </div>
          <form className="chat-composer" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="workspace-chat-message">Message</label>
            <Textarea id="workspace-chat-message" value={draft} maxLength={1000} rows={2} placeholder="Write a message" onChange={(event) => setDraft(event.target.value)} />
            <Button appearance="primary" icon={<SendRegular />} type="submit" aria-label="Send message" disabled={!draft.trim() || sending || connection !== 'connected'} />
            {chatError && <p className="chat-error" role="alert">{chatError}</p>}
          </form>
        </Card>
      </div>
    </section>
  )
}