const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Use a dynamic CORS configuration for local dev and production
const io = new Server(server, {
  cors: {
    origin: "*", // allow all origins for now
    methods: ["GET", "POST"]
  }
});

app.use(cors());

const PORT = process.env.PORT || 3001;

// Stores connected users
const users = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // When a user joins
  socket.on('join', (username) => {
    users.set(socket.id, username);
    io.emit('user-joined', { username, id: socket.id });
    console.log(`${username} joined with ID: ${socket.id}`);
    
    // Send updated user list to all
    io.emit('user-list', Array.from(users.values()));
  });

  // When a message is sent
  socket.on('send-message', (data) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const messageData = {
      username: users.get(socket.id) || 'Anonymous',
      text: data.text,
      timestamp,
      id: socket.id
    };
    
    // Broadcast to everyone (including sender)
    io.emit('receive-message', messageData);
  });

  // Typing indicators
  socket.on('typing', (isTyping) => {
    socket.broadcast.emit('user-typing', {
      id: socket.id,
      username: users.get(socket.id),
      isTyping
    });
  });

  // When a user disconnects
  socket.on('disconnect', () => {
    const username = users.get(socket.id);
    if (username) {
      console.log(`${username} disconnected`);
      users.delete(socket.id);
      io.emit('user-left', { username, id: socket.id });
      io.emit('user-list', Array.from(users.values()));
    }
  });
});

app.get('/', (req, res) => {
  res.send('Socket.IO Server is running');
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
