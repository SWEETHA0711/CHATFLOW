class ChatApp {
    constructor() {
        this.socket = io();
        this.currentUser = null;
        this.users = [];
        this.isTyping = false;
        this.typingTimeout = null;
        
        this.initializeElements();
        this.bindEvents();
        this.setupSocketEvents();
    }

    initializeElements() {
        // Login screen elements
        this.loginScreen = document.getElementById('login-screen');
        this.loginForm = document.getElementById('login-form');
        this.usernameInput = document.getElementById('username');
        this.avatarOptions = document.querySelectorAll('.avatar-option');
        
        // Chat screen elements
        this.chatScreen = document.getElementById('chat-screen');
        this.messagesContainer = document.getElementById('messages-container');
        this.messageForm = document.getElementById('message-form');
        this.messageInput = document.getElementById('message-input');
        this.sendBtn = document.getElementById('send-btn');
        this.usersToggle = document.getElementById('users-toggle');
        this.usersSidebar = document.getElementById('users-sidebar');
        this.closeSidebar = document.getElementById('close-sidebar');
        this.usersList = document.getElementById('users-list');
        this.onlineCount = document.getElementById('online-count');
        this.usersCount = document.querySelector('.users-count');
        this.typingIndicator = document.getElementById('typing-indicator');
        this.typingText = this.typingIndicator.querySelector('.typing-text');
        this.notificationSound = document.getElementById('notification-sound');

        this.selectedAvatar = '👨‍💻';
    }

    bindEvents() {
        // Login form
        this.loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        
        // Avatar selection
        this.avatarOptions.forEach(option => {
            option.addEventListener('click', () => this.selectAvatar(option));
        });

        // Message form
        this.messageForm.addEventListener('submit', (e) => this.handleSendMessage(e));
        
        // Message input typing
        this.messageInput.addEventListener('input', () => this.handleTyping());
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage(e);
            }
        });

        // Users sidebar
        this.usersToggle.addEventListener('click', () => this.toggleUsersSidebar());
        this.closeSidebar.addEventListener('click', () => this.closeUsersSidebar());

        // Click outside sidebar to close
        document.addEventListener('click', (e) => {
            if (this.usersSidebar.classList.contains('active') && 
                !this.usersSidebar.contains(e.target) && 
                !this.usersToggle.contains(e.target)) {
                this.closeUsersSidebar();
            }
        });

        // Window resize
        window.addEventListener('resize', () => {
            if (window.innerWidth > 768 && this.usersSidebar.classList.contains('active')) {
                this.closeUsersSidebar();
            }
        });
    }

    setupSocketEvents() {
        this.socket.on('connect', () => {
            console.log('Connected to server');
        });

        this.socket.on('users-list', (users) => {
            this.users = users;
            this.updateUsersDisplay();
        });

        this.socket.on('update-users-list', (users) => {
            this.users = users;
            this.updateUsersDisplay();
        });

        this.socket.on('user-connected', (user) => {
            this.showSystemMessage(`${user.name} joined the chat`, 'join');
        });

        this.socket.on('user-disconnected', (user) => {
            this.showSystemMessage(`${user.name} left the chat`, 'leave');
        });

        this.socket.on('receive-message', (messageData) => {
            this.displayMessage(messageData);
            this.playNotificationSound();
        });

        this.socket.on('user-typing', (data) => {
            this.showTypingIndicator(data.user, data.isTyping);
        });

        this.socket.on('disconnect', () => {
            console.log('Disconnected from server');
            this.showSystemMessage('Connection lost. Please refresh the page.', 'error');
        });
    }

    selectAvatar(option) {
        this.avatarOptions.forEach(opt => opt.classList.remove('selected'));
        option.classList.add('selected');
        this.selectedAvatar = option.dataset.avatar;
    }

    handleLogin(e) {
        e.preventDefault();
        const username = this.usernameInput.value.trim();
        
        if (!username) {
            this.showError('Please enter a username');
            return;
        }

        this.currentUser = {
            name: username,
            avatar: this.selectedAvatar
        };

        this.socket.emit('user-joined', this.currentUser);
        this.showChatScreen();
    }

    showChatScreen() {
        this.loginScreen.classList.add('hidden');
        this.chatScreen.classList.remove('hidden');
        this.messageInput.focus();
    }

    handleSendMessage(e) {
        e.preventDefault();
        const messageText = this.messageInput.value.trim();
        
        if (!messageText) return;

        const messageData = {
            text: messageText,
            id: Date.now() + Math.random()
        };

        this.socket.emit('send-message', messageData);
        this.messageInput.value = '';
        this.sendBtn.disabled = false;
        
        // Stop typing indicator
        if (this.isTyping) {
            this.socket.emit('typing', { isTyping: false });
            this.isTyping = false;
        }
    }

    handleTyping() {
        if (!this.isTyping) {
            this.socket.emit('typing', { isTyping: true });
            this.isTyping = true;
        }

        clearTimeout(this.typingTimeout);
        this.typingTimeout = setTimeout(() => {
            this.socket.emit('typing', { isTyping: false });
            this.isTyping = false;
        }, 1000);
    }

    displayMessage(messageData) {
        const isOwnMessage = messageData.user.name === this.currentUser.name;
        
        const messageElement = document.createElement('div');
        messageElement.className = `message ${isOwnMessage ? 'own' : ''}`;
        
        const time = new Date(messageData.timestamp).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });

        messageElement.innerHTML = `
            <div class="message-avatar">${messageData.user.avatar}</div>
            <div class="message-content">
                <div class="message-header">
                    <span class="message-username">${messageData.user.name}</span>
                    <span class="message-time">${time}</span>
                </div>
                <div class="message-text">${this.escapeHtml(messageData.text)}</div>
            </div>
        `;

        // Remove welcome message if it exists
        const welcomeMessage = this.messagesContainer.querySelector('.welcome-message');
        if (welcomeMessage) {
            welcomeMessage.remove();
        }

        this.messagesContainer.appendChild(messageElement);
        this.scrollToBottom();
    }

    showSystemMessage(text, type) {
        const messageElement = document.createElement('div');
        messageElement.className = 'system-message';
        messageElement.style.cssText = `
            text-align: center;
            color: rgba(255, 255, 255, 0.8);
            font-size: 14px;
            padding: 8px 16px;
            margin: 8px 0;
            border-radius: 20px;
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
        `;

        const icon = type === 'join' ? '👋' : type === 'leave' ? '👋' : '⚠️';
        messageElement.innerHTML = `<span style="margin-right: 8px;">${icon}</span>${text}`;

        // Remove welcome message if it exists
        const welcomeMessage = this.messagesContainer.querySelector('.welcome-message');
        if (welcomeMessage) {
            welcomeMessage.remove();
        }

        this.messagesContainer.appendChild(messageElement);
        this.scrollToBottom();
    }

    showTypingIndicator(username, isTyping) {
        if (isTyping && username !== this.currentUser.name) {
            this.typingText.textContent = `${username} is typing...`;
            this.typingIndicator.classList.remove('hidden');
            this.scrollToBottom();
        } else {
            this.typingIndicator.classList.add('hidden');
        }
    }

    updateUsersDisplay() {
        const onlineUsersCount = this.users.length;
        this.onlineCount.textContent = onlineUsersCount;
        this.usersCount.textContent = onlineUsersCount;

        this.usersList.innerHTML = this.users.map(user => `
            <div class="user-item">
                <div class="user-avatar">${user.avatar}</div>
                <div class="user-info">
                    <h4>${this.escapeHtml(user.name)}${user.name === this.currentUser?.name ? ' (You)' : ''}</h4>
                    <div class="user-status">
                        <i class="fas fa-circle"></i>
                        Online
                    </div>
                </div>
            </div>
        `).join('');
    }

    toggleUsersSidebar() {
        this.usersSidebar.classList.toggle('active');
    }

    closeUsersSidebar() {
        this.usersSidebar.classList.remove('active');
    }

    playNotificationSound() {
        if (this.notificationSound) {
            this.notificationSound.currentTime = 0;
            this.notificationSound.play().catch(() => {
                // Audio play failed, likely due to browser autoplay policy
            });
        }
    }

    scrollToBottom() {
        setTimeout(() => {
            this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
        }, 100);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(message) {
        // Simple error handling - could be enhanced with toast notifications
        alert(message);
    }
}

// Initialize the chat app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new ChatApp();
});