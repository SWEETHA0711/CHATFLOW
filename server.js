const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Store connected users
const users = new Map();

// Socket connection handling
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Handle user joining
  socket.on('user-joined', (userData) => {
    users.set(socket.id, userData);
    socket.broadcast.emit('user-connected', userData);
    
    // Send current users list to the new user
    const currentUsers = Array.from(users.values());
    socket.emit('users-list', currentUsers);
    
    // Broadcast updated users list to all clients
    io.emit('update-users-list', currentUsers);
  });

  // Handle new messages
  socket.on('send-message', (messageData) => {
    const user = users.get(socket.id);
    if (user) {
      const fullMessageData = {
        ...messageData,
        user: user,
        timestamp: new Date().toISOString()
      };
      io.emit('receive-message', fullMessageData);
    }
  });

  // Handle typing indicators
  socket.on('typing', (data) => {
    const user = users.get(socket.id);
    if (user) {
      socket.broadcast.emit('user-typing', { user: user.name, isTyping: data.isTyping });
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      users.delete(socket.id);
      socket.broadcast.emit('user-disconnected', user);
      
      // Broadcast updated users list
      const currentUsers = Array.from(users.values());
      io.emit('update-users-list', currentUsers);
    }
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});