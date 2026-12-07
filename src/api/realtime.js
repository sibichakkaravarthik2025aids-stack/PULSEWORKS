import { io } from 'socket.io-client'

let socket

export function connectRealtime(apiUrl) {
  const endpoint = apiUrl ? new URL(apiUrl, window.location.origin) : window.location

  if (socket?.connected) return socket

  if (socket) socket.disconnect()
  socket = io(endpoint.origin, { withCredentials: true })
  return socket
}

export function disconnectRealtime() {
  socket?.disconnect()
  socket = null
}
