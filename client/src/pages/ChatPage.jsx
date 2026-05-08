import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PresenceDot from '../components/PresenceDot'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { connectSocket, disconnectSocket, getSocket } from '../lib/socket'

const formatTime = (dateString) =>
  new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const EMOJIS = ['😀', '😂', '😍', '🔥', '👍', '🙏', '🎉', '💬', '🚀', '😎']

const ChatPage = () => {
  const { user, token, logout, updateUser } = useAuth()

  const [friends, setFriends] = useState([])
  const [requests, setRequests] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [messages, setMessages] = useState([])
  const [activeFriendId, setActiveFriendId] = useState('')
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [onlineUsers, setOnlineUsers] = useState([])
  const [typingUsers, setTypingUsers] = useState([])
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [profilePictureInput, setProfilePictureInput] = useState(user.profilePicture || '')

  const typingTimer = useRef(null)

  const activeFriend = useMemo(
    () => friends.find((item) => item._id === activeFriendId),
    [friends, activeFriendId],
  )

  const loadBaseData = async () => {
    const [friendsRes, requestsRes, notificationsRes] = await Promise.all([
      api.get('/friends/list'),
      api.get('/friends/requests/incoming'),
      api.get('/notifications'),
    ])

    setFriends(friendsRes.data.friends)
    setRequests(requestsRes.data.requests)
    setNotifications(notificationsRes.data.notifications)
    setUnreadCount(notificationsRes.data.unreadCount || 0)

    if (!activeFriendId && friendsRes.data.friends.length > 0) {
      setActiveFriendId(friendsRes.data.friends[0]._id)
    }
  }

  useEffect(() => {
    loadBaseData()
  }, [])

  useEffect(() => {
    setProfilePictureInput(user.profilePicture || '')
  }, [user.profilePicture])

  useEffect(() => {
    if (!activeFriendId) {
      setMessages([])
      return
    }

    const loadMessages = async () => {
      const { data } = await api.get(`/chat/with/${activeFriendId}`)
      setMessages(data.messages)

      await api.post(`/chat/with/${activeFriendId}/read`)
      const socket = getSocket()
      if (socket) {
        socket.emit('message:read', { withUserId: activeFriendId })
      }
    }

    loadMessages()
  }, [activeFriendId])

  useEffect(() => {
    const socket = connectSocket(token)

    socket.on('connect', () => {
      socket.emit('presence:list')
    })

    socket.on('presence:list', (payload) => {
      setOnlineUsers(payload.onlineUsers || [])
    })

    socket.on('presence:update', (payload) => {
      setOnlineUsers(payload.onlineUsers || [])
      setFriends((prev) =>
        prev.map((item) =>
          item._id === payload.userId ? { ...item, lastSeenAt: payload.lastSeenAt } : item,
        ),
      )
    })

    socket.on('message:new', (message) => {
      if (
        message.sender === activeFriendId ||
        (message.sender === user._id && message.receiver === activeFriendId)
      ) {
        setMessages((prev) => {
          if (prev.some((item) => item._id === message._id)) {
            return prev
          }
          return [...prev, message]
        })
      }
      loadBaseData()
    })

    socket.on('message:delivered', ({ messageId, deliveredAt }) => {
      setMessages((prev) =>
        prev.map((item) => (item._id === messageId ? { ...item, deliveredAt } : item)),
      )
    })

    socket.on('message:read', ({ messageIds, readAt }) => {
      const lookup = new Set(messageIds || [])
      setMessages((prev) =>
        prev.map((item) =>
          lookup.has(item._id)
            ? { ...item, deliveredAt: item.deliveredAt || readAt, readAt }
            : item,
        ),
      )
    })

    socket.on('typing:start', ({ fromUserId }) => {
      setTypingUsers((prev) => (prev.includes(fromUserId) ? prev : [...prev, fromUserId]))
    })

    socket.on('typing:stop', ({ fromUserId }) => {
      setTypingUsers((prev) => prev.filter((id) => id !== fromUserId))
    })

    socket.on('notification:new', (notification) => {
      setNotifications((prev) => [notification, ...prev])
      setUnreadCount((prev) => prev + 1)
    })

    return () => {
      socket.off('presence:list')
      socket.off('presence:update')
      socket.off('message:new')
      socket.off('typing:start')
      socket.off('typing:stop')
      socket.off('notification:new')
      socket.off('message:delivered')
      socket.off('message:read')
      disconnectSocket()
    }
  }, [token, activeFriendId, user._id])

  const searchUsers = async () => {
    const { data } = await api.get('/friends/search', { params: { q: search } })
    setSearchResults(data.users)
  }

  const sendFriendRequest = async (toUserId) => {
    await api.post('/friends/requests', { toUserId })
    setSearchResults((prev) => prev.filter((item) => item._id !== toUserId))
  }

  const respondToRequest = async (requestId, action) => {
    await api.post(`/friends/requests/${requestId}/respond`, { action })
    await loadBaseData()
  }

  const sendMessage = () => {
    if (!activeFriendId || !text.trim()) {
      return
    }

    const socket = getSocket()
    socket.emit('message:send', { toUserId: activeFriendId, content: text })
    socket.emit('typing:stop', { toUserId: activeFriendId })
    setText('')
    setShowEmojiPicker(false)
  }

  const removeFriend = async () => {
    if (!activeFriendId || !activeFriend) {
      return
    }

    const confirmed = window.confirm(`Remove ${activeFriend.username} from your friends?`)
    if (!confirmed) {
      return
    }

    await api.delete(`/friends/${activeFriendId}`)
    await loadBaseData()
    setMessages([])
    setActiveFriendId('')
  }

  const handleTyping = (value) => {
    setText(value)

    if (!activeFriendId) {
      return
    }

    const socket = getSocket()
    socket.emit('typing:start', { toUserId: activeFriendId })

    if (typingTimer.current) {
      clearTimeout(typingTimer.current)
    }

    typingTimer.current = setTimeout(() => {
      socket.emit('typing:stop', { toUserId: activeFriendId })
    }, 800)
  }

  const markNotificationRead = async (notificationId) => {
    await api.post(`/notifications/${notificationId}/read`)
    setNotifications((prev) =>
      prev.map((item) => (item._id === notificationId ? { ...item, readAt: new Date().toISOString() } : item)),
    )
    setUnreadCount((prev) => Math.max(0, prev - 1))
  }

  const markAllNotificationsRead = async () => {
    await api.post('/notifications/read-all')
    setNotifications((prev) => prev.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
    setUnreadCount(0)
  }

  const updateProfilePicture = async () => {
    const { data } = await api.patch('/auth/me/profile-picture', {
      profilePicture: profilePictureInput,
    })
    updateUser(data.user)
  }

  const appendEmoji = (emoji) => {
    handleTyping(`${text}${emoji}`)
  }

  const messageStatus = (message) => {
    if (message.readAt) {
      return 'Read'
    }
    if (message.deliveredAt) {
      return 'Delivered'
    }
    return 'Sent'
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl p-4 text-slate-100 md:p-6">
      <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/70 bg-slate-900/50 p-4">
        <div className="flex items-center gap-3">
          <img
            src={user.profilePicture || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user.username)}`}
            alt={user.username}
            className="size-12 rounded-full border border-slate-600 object-cover"
          />
          <p className="text-sm uppercase tracking-[0.2em] text-teal-300">Realtime Social Chat</p>
          <h1 className="title-font text-2xl">Hello, {user.username}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip rounded-lg px-3 py-2 text-sm text-amber-200">Unread: {unreadCount}</span>
          {user.role === 'admin' && (
            <Link to="/admin" className="chip rounded-lg px-3 py-2 text-sm hover:border-amber-300">
              Admin
            </Link>
          )}
          <button onClick={logout} className="rounded-lg bg-rose-400 px-3 py-2 text-sm font-semibold text-slate-900">
            Logout
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-[290px_1fr]">
        <aside className="glass space-y-4 rounded-2xl p-4">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-300">Profile picture URL</p>
            <div className="flex gap-2">
              <input
                className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-amber-300"
                value={profilePictureInput}
                onChange={(event) => setProfilePictureInput(event.target.value)}
                placeholder="https://..."
              />
              <button
                onClick={updateProfilePicture}
                className="rounded-lg bg-amber-300 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                Save
              </button>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-300">Find people</p>
            <div className="flex gap-2">
              <input
                className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-teal-300"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search users"
              />
              <button onClick={searchUsers} className="rounded-lg bg-teal-400 px-3 py-2 text-sm font-semibold text-slate-900">
                Go
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {searchResults.map((item) => (
                <div key={item._id} className="chip flex items-center justify-between rounded-lg px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <img
                      src={item.profilePicture || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(item.username)}`}
                      alt={item.username}
                      className="size-7 rounded-full border border-slate-700 object-cover"
                    />
                    <span>{item.username}</span>
                  </div>
                  <button onClick={() => sendFriendRequest(item._id)} className="text-teal-300">
                    Add
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-300">Friend requests</p>
            <div className="space-y-2">
              {requests.map((item) => (
                <div key={item._id} className="chip rounded-lg px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <img
                      src={item.from.profilePicture || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(item.from.username)}`}
                      alt={item.from.username}
                      className="size-7 rounded-full border border-slate-700 object-cover"
                    />
                    <p>{item.from.username}</p>
                  </div>
                  <div className="mt-1 flex gap-2 text-xs">
                    <button onClick={() => respondToRequest(item._id, 'accept')} className="text-emerald-300">
                      Accept
                    </button>
                    <button onClick={() => respondToRequest(item._id, 'reject')} className="text-rose-300">
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-300">Notifications</p>
              <button onClick={markAllNotificationsRead} className="text-xs text-teal-300 hover:text-teal-200">
                Mark all read
              </button>
            </div>
            <div className="max-h-40 space-y-2 overflow-auto pr-1 text-sm">
              {notifications.map((item, index) => (
                <div
                  key={`${item._id || index}`}
                  className={`chip rounded-lg px-3 py-2 text-slate-300 ${item.readAt ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{item.text}</span>
                    {!item.readAt && item._id && (
                      <button
                        onClick={() => markNotificationRead(item._id)}
                        className="text-[11px] text-amber-300"
                      >
                        Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section className="glass grid min-h-[72vh] grid-rows-[auto_1fr_auto] rounded-2xl">
          <header className="border-b border-slate-700/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Friends</p>
              {activeFriendId && (
                <button
                  onClick={removeFriend}
                  className="rounded-lg border border-rose-400/50 px-2 py-1 text-xs text-rose-300 hover:border-rose-300"
                >
                  Remove friend
                </button>
              )}
            </div>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {friends.map((item) => {
                const online = onlineUsers.includes(item._id)
                return (
                  <button
                    key={item._id}
                    onClick={() => setActiveFriendId(item._id)}
                    className={`chip flex min-w-max items-center gap-2 rounded-full px-3 py-2 text-sm transition ${
                      activeFriendId === item._id ? 'border-teal-300' : ''
                    }`}
                  >
                    <img
                      src={item.profilePicture || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(item.username)}`}
                      alt={item.username}
                      className="size-6 rounded-full border border-slate-700 object-cover"
                    />
                    <PresenceDot activeNow={online} />
                    <span>{item.username}</span>
                    <span className="text-xs text-slate-400">
                      {online ? 'Active now' : `Last seen ${formatTime(item.lastSeenAt)}`}
                    </span>
                  </button>
                )
              })}
            </div>
          </header>

          <div className="space-y-2 overflow-y-auto p-4">
            {messages.map((item) => {
              const mine = item.sender === user._id
              return (
                <div key={item._id} className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? 'ml-auto bg-teal-400/85 text-slate-950' : 'bg-slate-700/75 text-slate-100'}`}>
                  {!mine && activeFriend?.profilePicture && (
                    <img
                      src={activeFriend.profilePicture}
                      alt={activeFriend.username}
                      className="mb-1 size-5 rounded-full border border-slate-600 object-cover"
                    />
                  )}
                  <p>{item.content}</p>
                  <p className={`mt-1 text-[11px] ${mine ? 'text-slate-900/80' : 'text-slate-300'}`}>
                    {formatTime(item.createdAt)} {mine ? `· ${messageStatus(item)}` : ''}
                  </p>
                </div>
              )
            })}
            {typingUsers.includes(activeFriendId) && (
              <p className="text-xs text-amber-300">{activeFriend?.username} is typing...</p>
            )}
          </div>

          <footer className="border-t border-slate-700/70 p-4">
            {showEmojiPicker && (
              <div className="mb-2 flex flex-wrap gap-2 rounded-xl border border-slate-700 bg-slate-900/70 p-2">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => appendEmoji(emoji)}
                    className="rounded-lg px-2 py-1 text-lg hover:bg-slate-800"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-3 outline-none focus:border-teal-300"
                value={text}
                onChange={(event) => handleTyping(event.target.value)}
                placeholder={activeFriendId ? 'Type your message...' : 'Select a friend to start chatting'}
                disabled={!activeFriendId}
              />
              <button
                onClick={() => setShowEmojiPicker((prev) => !prev)}
                disabled={!activeFriendId}
                className="rounded-xl chip px-3 py-3 text-sm disabled:opacity-60"
              >
                Emoji
              </button>
              <button
                onClick={sendMessage}
                disabled={!activeFriendId}
                className="rounded-xl bg-amber-300 px-4 py-3 font-semibold text-slate-900 disabled:opacity-60"
              >
                Send
              </button>
            </div>
          </footer>
        </section>
      </section>
    </main>
  )
}

export default ChatPage
