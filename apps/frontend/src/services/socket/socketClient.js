// socketClient.js

import { io } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

const socket = io(socketUrl, {
  autoConnect: false,
  transports: ['websocket'],
  withCredentials: true,
});

export const connectSocket = () => {
  if (!socket.connected) {
    socket.connect();
  }
};

export const disconnectSocket = () => {
  socket.disconnect();
};

export const subscribe = (event, callback) => {
  socket.on(event, callback);
  return () => socket.off(event, callback);
};

export const emitEvent = (event, payload) => {
  if (!socket.connected) {
    return;
  }
  socket.emit(event, payload);
};

export const onConnectionEvents = () => {
  // La autenticación usa la cookie HttpOnly del handshake; no registra datos de sesión.
};

export { socket };
