// ===== ADMIN CHAT DASHBOARD =====

// Global variables
let activeSessions = [];
let currentSession = null;
let messagePolling = null;
let sessionPolling = null;
let lastMessageId = 0;
let searchTerm = '';
let isLoading = true;
let isSending = false;

// DOM Elements
const chatListView = document.getElementById('chatListView');
const chatWindowView = document.getElementById('chatWindowView');
const emptyChatWindow = document.getElementById('emptyChatWindow');
const activeChatWindow = document.getElementById('activeChatWindow');
const chatList = document.getElementById('chatList');
const messagesArea = document.getElementById('chatMessagesArea');
const mobileBackBtn = document.getElementById('mobileBackBtn');
const mobileNavTitle = document.getElementById('mobileNavTitle');
const chatSearch = document.getElementById('chatSearch');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const emojiPicker = document.getElementById('emojiPicker');

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', function() {
  console.log('Admin chat dashboard loaded');
  
  // Load initial data
  loadChatSessions();
  
  // Start polling
  startSessionPolling();
  
  // Setup all event listeners
  setupEventListeners();
  
  // Check screen size
  checkScreenSize();
  
  // Setup quick reply scroll
  setupQuickReplyScroll();
  
  // Window resize handler
  window.addEventListener('resize', function() {
    checkScreenSize();
    setTimeout(setupQuickReplyScroll, 200);
  });
  
  console.log('All systems initialized');
});

// ===== EVENT LISTENERS SETUP =====
function setupEventListeners() {
  if (chatSearch) {
    chatSearch.addEventListener('input', function(e) {
      searchTerm = e.target.value;
      renderChatList();
    });
  }

  if (messageInput) {
    messageInput.addEventListener('input', function() {
      autoResize(this);
    });
    
    messageInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  if (sendButton) {
    sendButton.addEventListener('click', sendMessage);
  }

  document.addEventListener('click', function(e) {
    if (emojiPicker && !emojiPicker.contains(e.target) && 
        !e.target.closest('[onclick="toggleEmojiPicker()"]')) {
      emojiPicker.style.display = 'none';
    }
  });
  
  if (mobileBackBtn) {
    mobileBackBtn.addEventListener('click', goBackToList);
  }
}

// ===== VIEW MANAGEMENT =====
function checkScreenSize() {
  const isMobile = window.innerWidth < 992;
  
  if (isMobile) {
    if (currentSession) {
      showChatWindow();
    } else {
      showChatList();
    }
  } else {
    chatListView.style.display = 'block';
    chatWindowView.style.display = 'flex';
    if (mobileBackBtn) mobileBackBtn.style.display = 'none';
  }
}

function showChatList() {
  if (window.innerWidth < 992) {
    chatListView.style.display = 'block';
    chatWindowView.style.display = 'none';
    chatWindowView.classList.remove('active');
    if (mobileBackBtn) mobileBackBtn.style.display = 'none';
    if (mobileNavTitle) mobileNavTitle.textContent = 'Chats';
  }
}

function showChatWindow() {
  if (window.innerWidth < 992) {
    chatListView.style.display = 'none';
    chatWindowView.style.display = 'flex';
    chatWindowView.classList.add('active');
    if (mobileBackBtn) mobileBackBtn.style.display = 'flex';
    if (mobileNavTitle && currentSession) {
      mobileNavTitle.textContent = currentSession.user_name || 'Chat';
    }
  }
}

function goBackToList() {
  if (window.innerWidth < 992) {
    currentSession = null;
    showChatList();
    
    if (emptyChatWindow) emptyChatWindow.style.display = 'flex';
    if (activeChatWindow) activeChatWindow.style.display = 'none';
    
    if (messagePolling) {
      clearInterval(messagePolling);
      messagePolling = null;
    }
  }
}

function closeChatWindow() {
  goBackToList();
}

// ===== LOAD CHAT SESSIONS =====
async function loadChatSessions() {
  try {
    const response = await fetch('backend/get_admin_chats.php');
    const data = await response.json();
    
    if (data.success) {
      activeSessions = data.chats || [];
      renderChatList();
      updateChatCounts();
      isLoading = false;
    } else {
      showError('Failed to load chat sessions');
    }
  } catch (error) {
    console.error('Error loading chats:', error);
    showError('Network error loading chats');
    isLoading = false;
  }
}

// Render chat list
function renderChatList() {
  if (!chatList) return;
  
  const filteredSessions = filterSessions(activeSessions, searchTerm);
  
  if (isLoading) {
    chatList.innerHTML = `
      <div class="text-center py-5">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading...</span>
        </div>
        <p class="mt-3 opacity-75">Loading conversations...</p>
      </div>
    `;
    return;
  }
  
  if (filteredSessions.length === 0) {
    chatList.innerHTML = `
      <div class="text-center py-5">
        <i class="fas fa-comment-slash fa-3x mb-3 opacity-50"></i>
        <p class="opacity-75">No active conversations</p>
        <small class="opacity-50">New chats will appear here</small>
      </div>
    `;
    return;
  }
  
  chatList.innerHTML = filteredSessions.map(session => `
    <div class="chat-item ${session.session_id === currentSession?.session_id ? 'active' : ''} ${session.unread_count > 0 ? 'unread' : ''}" 
         onclick="selectChat('${session.session_id}')">
      <div class="chat-avatar">
        <i class="fas fa-user"></i>
        <span class="online-indicator"></span>
      </div>
      <div class="chat-info">
        <div class="chat-name">
          <span>${session.user_name || 'Guest'}</span>
          <span class="chat-time">${formatTime(session.last_message_time)}</span>
        </div>
        <div class="chat-preview">${session.last_message ? escapeHtml(session.last_message.substring(0, 40)) + (session.last_message.length > 40 ? '...' : '') : 'No messages yet'}</div>
        ${session.tracking_code ? `
          <div class="order-tag">
            <i class="fas fa-box me-1"></i>${escapeHtml(session.tracking_code)}
          </div>
        ` : ''}
      </div>
      ${session.unread_count > 0 ? `
        <span class="unread-badge">${session.unread_count}</span>
      ` : ''}
    </div>
  `).join('');
}

// Filter sessions
function filterSessions(sessions, term) {
  if (!term) return sessions;
  const lowerTerm = term.toLowerCase();
  return sessions.filter(s => 
    (s.user_name && s.user_name.toLowerCase().includes(lowerTerm)) ||
    (s.tracking_code && s.tracking_code.toLowerCase().includes(lowerTerm))
  );
}

// ===== SELECT CHAT =====
async function selectChat(sessionId) {
  const session = activeSessions.find(s => s.session_id === sessionId);
  if (!session) return;
  
  // Don't reload if same session
  if (currentSession?.session_id === sessionId) return;
  
  currentSession = session;
  lastMessageId = 0;
  
  // Update UI
  document.querySelectorAll('.chat-item').forEach(item => {
    item.classList.remove('active');
  });
  
  const clickedItem = event?.currentTarget;
  if (clickedItem) {
    clickedItem.classList.add('active');
  }
  
  showChatWindow();
  updateChatWindowHeader(session);
  
  if (emptyChatWindow) emptyChatWindow.style.display = 'none';
  if (activeChatWindow) activeChatWindow.style.display = 'flex';
  
  // Load messages
  await loadChatMessages(sessionId);
  
  // Stop previous polling
  if (messagePolling) {
    clearInterval(messagePolling);
    messagePolling = null;
  }
  
  // Start new polling
  startMessagePolling(sessionId);
  
  // ===== FIX 1: Mark as read immediately and update all notifications =====
  await markSessionAsRead(sessionId);
}

// Update chat window header
function updateChatWindowHeader(session) {
  const header = document.getElementById('chatWindowCustomerInfo');
  if (!header) return;
  
  header.innerHTML = `
    <div class="customer-avatar">
      <i class="fas fa-user"></i>
    </div>
    <div class="customer-details">
      <h6 class="mb-1">${escapeHtml(session.user_name || 'Guest')}</h6>
      <small>
        <i class="fas fa-clock me-1"></i>
        Started: ${formatDate(session.created_at)}
      </small>
    </div>
  `;
  
  if (window.innerWidth < 992 && mobileNavTitle) {
    mobileNavTitle.textContent = session.user_name || 'Chat';
  }
}

// ===== FIX 2: Enhanced mark as read function with API call =====
async function markSessionAsRead(sessionId) {
  // Update local state
  const sessionIndex = activeSessions.findIndex(s => s.session_id === sessionId);
  if (sessionIndex !== -1) {
    activeSessions[sessionIndex].unread_count = 0;
    renderChatList();
    updateChatCounts();
  }
  
  // ===== FIX 3: Call backend to mark messages as read =====
  try {
    await fetch('backend/mark_messages_read.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId })
    });
    // Don't wait for response, continue
  } catch (error) {
    console.error('Error marking messages as read:', error);
  }
  
  // ===== FIX 4: Force refresh sessions to update notification badges =====
  setTimeout(() => {
    refreshSessions();
  }, 500);
}

// ===== LOAD MESSAGES =====
async function loadChatMessages(sessionId) {
  if (!messagesArea) return;
  
  try {
    messagesArea.innerHTML = `
      <div class="text-center py-5">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading messages...</span>
        </div>
        <p class="mt-3 opacity-75">Loading conversation...</p>
      </div>
    `;
    
    const response = await fetch(`backend/get_chat_messages.php?session_id=${encodeURIComponent(sessionId)}`);
    const data = await response.json();
    
    if (data.success) {
      if (data.messages && data.messages.length > 0) {
        displayMessages(data.messages);
        lastMessageId = data.messages[data.messages.length - 1].id;
      } else {
        messagesArea.innerHTML = `
          <div class="empty-chat-window" style="display: flex;">
            <i class="fas fa-comment-dots"></i>
            <h5>No messages yet</h5>
            <p class="opacity-75">Start the conversation with this customer</p>
          </div>
        `;
      }
    } else {
      throw new Error(data.error || 'Failed to load messages');
    }
  } catch (error) {
    console.error('Error loading messages:', error);
    if (messagesArea) {
      messagesArea.innerHTML = `
        <div class="empty-chat-window" style="display: flex;">
          <i class="fas fa-exclamation-circle"></i>
          <h5>Error loading messages</h5>
          <p class="opacity-75">Please try refreshing</p>
        </div>
      `;
    }
  }
}

// Display messages
function displayMessages(messages) {
  if (!messagesArea) return;
  
  messagesArea.innerHTML = '';
  
  let lastDate = null;
  
  messages.forEach(msg => {
    // Add date separator if date changed
    const msgDate = new Date(msg.created_at).toDateString();
    if (msgDate !== lastDate) {
      addDateSeparator(msg.created_at);
      lastDate = msgDate;
    }
    
    const messageRow = document.createElement('div');
    messageRow.className = `message-row ${msg.sender_type === 'admin' ? 'sent' : 'received'}`;
    
    const time = new Date(msg.created_at).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    // Check message type and render accordingly
    if (msg.message_type === 'image') {
      // Render image message
      messageRow.innerHTML = `
        <div class="message-wrapper">
          <img src="${msg.image_url}" 
               class="message-image ${msg.sender_type === 'admin' ? 'sent' : 'received'}" 
               onclick="previewImage('${msg.image_url}')" 
               alt="Shared image"
               loading="lazy"
               onerror="this.onerror=null; this.src='assets/image-error.png';">
          <div class="message-time">
            ${time}
            ${msg.sender_type === 'admin' ? `
              <span class="message-status">
                <i class="fas fa-check${msg.is_read ? ' read' : ''}"></i>
              </span>
            ` : ''}
          </div>
        </div>
      `;
    } else {
      // Render text message
      messageRow.innerHTML = `
        <div class="message-wrapper">
          <div class="message-bubble">${escapeHtml(msg.message)}</div>
          <div class="message-time">
            ${time}
            ${msg.sender_type === 'admin' ? `
              <span class="message-status">
                <i class="fas fa-check${msg.is_read ? ' read' : ''}"></i>
              </span>
            ` : ''}
          </div>
        </div>
      `;
    }
    
    messagesArea.appendChild(messageRow);
  });
  
  scrollToBottom();
}

// Add date separator
function addDateSeparator(dateString) {
  if (!messagesArea) return;
  
  const separator = document.createElement('div');
  separator.className = 'date-separator';
  
  const date = new Date(dateString).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
  
  separator.innerHTML = `<span>${date}</span>`;
  messagesArea.appendChild(separator);
}

// ===== MESSAGE POLLING =====
function startMessagePolling(sessionId) {
  if (messagePolling) {
    clearInterval(messagePolling);
  }
  
  messagePolling = setInterval(async () => {
    if (!sessionId || !messagesArea) return;
    
    try {
      const response = await fetch(`backend/get_chat_messages.php?session_id=${encodeURIComponent(sessionId)}&after=${lastMessageId}`);
      const data = await response.json();
      
      if (data.success && data.messages && data.messages.length > 0) {
        if (messagesArea.querySelector('.empty-chat-window')) {
          messagesArea.innerHTML = '';
        }
        
        let hasNewUserMessages = false;
        
        data.messages.forEach(msg => {
          const messageRow = document.createElement('div');
          messageRow.className = `message-row ${msg.sender_type === 'admin' ? 'sent' : 'received'}`;
          
          const time = new Date(msg.created_at).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
          });
          
          messageRow.innerHTML = `
            <div class="message-wrapper">
              <div class="message-bubble">${escapeHtml(msg.message)}</div>
              <div class="message-time">${time}</div>
            </div>
          `;
          
          messagesArea.appendChild(messageRow);
          lastMessageId = msg.id;
          
          if (msg.sender_type === 'user') {
            hasNewUserMessages = true;
          }
        });
        
        scrollToBottom();
        
        if (hasNewUserMessages) {
          refreshSessions();
        }
      }
    } catch (error) {
      console.error('Error polling messages:', error);
    }
  }, 3000);
}

// ===== SEND MESSAGE =====
async function sendMessage() {
  if (isSending) return;
  if (!messageInput) return;
  
  const message = messageInput.value.trim();
  
  if (!message || !currentSession) return;
  
  isSending = true;
  if (sendButton) sendButton.disabled = true;
  
  try {
    const response = await fetch('backend/send_chat_message.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: currentSession.session_id,
        message: message,
        sender_type: 'admin'
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      messageInput.value = '';
      autoResize(messageInput);
      
      if (messagesArea && messagesArea.querySelector('.empty-chat-window')) {
        messagesArea.innerHTML = '';
      }
      
      if (messagesArea) {
        const messageRow = document.createElement('div');
        messageRow.className = 'message-row sent';
        
        const time = new Date().toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit' 
        });
        
        messageRow.innerHTML = `
          <div class="message-wrapper">
            <div class="message-bubble">${escapeHtml(message)}</div>
            <div class="message-time">
              ${time}
              <span class="message-status">
                <i class="fas fa-check"></i>
              </span>
            </div>
          </div>
        `;
        
        messagesArea.appendChild(messageRow);
        scrollToBottom();
      }
      
      if (data.message_id) {
        lastMessageId = data.message_id;
      }
    } else {
      alert('Failed to send message. Please try again.');
    }
  } catch (error) {
    console.error('Error sending message:', error);
    alert('Failed to send message. Please check your connection.');
  } finally {
    isSending = false;
    if (sendButton) sendButton.disabled = false;
  }
}

// ===== QUICK REPLY =====
function sendQuickReply(text) {
  if (messageInput) {
    messageInput.value = text;
    sendMessage();
  }
}

// ===== EMOJI PICKER =====
function toggleEmojiPicker() {
  if (!emojiPicker) return;
  
  if (emojiPicker.style.display === 'none' || !emojiPicker.style.display) {
    emojiPicker.style.display = 'block';
  } else {
    emojiPicker.style.display = 'none';
  }
}

function addEmoji(emoji) {
  if (messageInput) {
    messageInput.value += emoji;
    messageInput.focus();
  }
  toggleEmojiPicker();
}

// ===== SESSION MANAGEMENT =====
function startSessionPolling() {
  if (sessionPolling) {
    clearInterval(sessionPolling);
  }
  
  sessionPolling = setInterval(() => {
    refreshSessions();
  }, 5000); // Reduced to 5 seconds for faster updates
}

async function refreshSessions() {
  try {
    const response = await fetch('backend/get_admin_chats.php');
    const data = await response.json();
    
    if (data.success) {
      const previousSessions = [...activeSessions];
      activeSessions = data.chats || [];
      
      if (currentSession) {
        const updatedCurrent = activeSessions.find(s => s.session_id === currentSession.session_id);
        if (updatedCurrent) {
          currentSession = updatedCurrent;
        }
      }
      
      renderChatList();
      updateChatCounts();
      
      // ===== FIX 5: Check if any sessions had unread count changes =====
      const previousUnreadTotal = previousSessions.reduce((sum, s) => sum + (s.unread_count || 0), 0);
      const newUnreadTotal = activeSessions.reduce((sum, s) => sum + (s.unread_count || 0), 0);
      
      if (previousUnreadTotal !== newUnreadTotal) {
        console.log('Unread count updated:', newUnreadTotal);
      }
    }
  } catch (error) {
    console.error('Error refreshing sessions:', error);
  }
}

function refreshCurrentChat() {
  if (currentSession) {
    loadChatMessages(currentSession.session_id);
  }
}

// ===== QUICK REPLY SCROLL FUNCTIONS =====
function scrollQuickReplies(direction) {
  const scrollContainer = document.getElementById('quickRepliesScroll');
  if (!scrollContainer) return;
  
  const scrollAmount = 200;
  
  if (direction === 'left') {
    scrollContainer.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
  } else if (direction === 'right') {
    scrollContainer.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  }
}

function setupQuickReplyScroll() {
  const scrollContainer = document.getElementById('quickRepliesScroll');
  const leftIndicator = document.getElementById('scrollIndicatorLeft');
  const rightIndicator = document.getElementById('scrollIndicatorRight');
  
  if (!scrollContainer || !leftIndicator || !rightIndicator) return;
  
  function checkScroll() {
    if (scrollContainer.scrollLeft > 10) {
      leftIndicator.classList.add('visible');
    } else {
      leftIndicator.classList.remove('visible');
    }
    
    const maxScroll = scrollContainer.scrollWidth - scrollContainer.clientWidth;
    if (scrollContainer.scrollLeft < maxScroll - 10) {
      rightIndicator.classList.add('visible');
    } else {
      rightIndicator.classList.remove('visible');
    }
  }
  
  scrollContainer.removeEventListener('scroll', checkScroll);
  scrollContainer.addEventListener('scroll', checkScroll);
  
  leftIndicator.onclick = function() {
    scrollQuickReplies('left');
  };
  
  rightIndicator.onclick = function() {
    scrollQuickReplies('right');
  };
  
  setTimeout(checkScroll, 200);
  
  const activeChatWindow = document.getElementById('activeChatWindow');
  if (activeChatWindow) {
    const observer = new MutationObserver(function(mutations) {
      mutations.forEach(function(mutation) {
        if (mutation.target.style.display !== 'none') {
          setTimeout(checkScroll, 200);
        }
      });
    });
    
    observer.observe(activeChatWindow, { 
      attributes: true, 
      attributeFilter: ['style'] 
    });
  }
  
  const messagesArea = document.getElementById('chatMessagesArea');
  if (messagesArea) {
    const messageObserver = new MutationObserver(function() {
      setTimeout(checkScroll, 200);
    });
    
    messageObserver.observe(messagesArea, { 
      childList: true, 
      subtree: true 
    });
  }
}

// ===== UTILITY FUNCTIONS =====
function updateChatCounts() {
  const totalUnread = activeSessions.reduce((sum, s) => sum + (s.unread_count || 0), 0);
  const desktopCount = document.getElementById('desktopActiveCount');
  const desktopChatCount = document.getElementById('desktopChatCount');
  
  if (desktopCount) {
    desktopCount.textContent = `${activeSessions.length} active`;
  }
  
  if (desktopChatCount) {
    desktopChatCount.textContent = activeSessions.length;
  }
  
  // ===== FIX 6: Also update the admin dashboard notification =====
  updateAdminDashboardNotification(totalUnread);
}

// ===== FIX 7: Function to update admin dashboard notification =====
function updateAdminDashboardNotification(unreadCount) {
  // Update iframe or localStorage for admin dashboard
  localStorage.setItem('chatUnreadCount', unreadCount);
  
  // Trigger event for admin dashboard
  const event = new CustomEvent('chatUnreadUpdate', { detail: { count: unreadCount } });
  window.dispatchEvent(event);
  
  // Update page title with notification
  if (unreadCount > 0) {
    document.title = `(${unreadCount}) Admin Chat`;
  } else {
    document.title = 'Admin Chat';
  }
}

function formatTime(dateString) {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  } catch (e) {
    return '';
  }
}

function formatDate(dateString) {
  if (!dateString) return 'Unknown';
  try {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return 'Unknown';
  }
}

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function autoResize(textarea) {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = (textarea.scrollHeight) + 'px';
}

function scrollToBottom() {
  if (messagesArea) {
    messagesArea.scrollTop = messagesArea.scrollHeight;
  }
}

function showError(message) {
  if (!chatList) return;
  
  chatList.innerHTML = `
    <div class="text-center py-5">
      <i class="fas fa-exclamation-circle fa-3x mb-3 text-danger"></i>
      <p class="opacity-75">${escapeHtml(message)}</p>
      <button class="btn glass-btn mt-3" onclick="location.reload()">
        <i class="fas fa-sync-alt me-2"></i>Retry
      </button>
    </div>
  `;
}

// ===== MOBILE MENU FUNCTIONS =====
function toggleMobileMenu() {
  const menu = document.getElementById('mobileMenuDropdown');
  if (!menu) return;
  
  if (menu.style.display === 'none' || !menu.style.display) {
    closeAllMenus();
    menu.style.display = 'block';
    
    setTimeout(() => {
      document.addEventListener('click', closeMenuOnClickOutside);
    }, 100);
  } else {
    menu.style.display = 'none';
  }
}

function closeMenuOnClickOutside(event) {
  const menu = document.getElementById('mobileMenuDropdown');
  const menuBtn = document.getElementById('menuBtn');
  
  if (menu && !menu.contains(event.target) && !menuBtn?.contains(event.target)) {
    menu.style.display = 'none';
    document.removeEventListener('click', closeMenuOnClickOutside);
  }
}

function closeAllMenus() {
  const menu = document.getElementById('mobileMenuDropdown');
  const modal = document.getElementById('newChatModal');
  
  if (menu) menu.style.display = 'none';
  if (modal) modal.style.display = 'none';
}

function refreshChats() {
  showToast('Refreshing chats...', 'info');
  loadChatSessions();
  closeAllMenus();
}

function markAllAsRead() {
  activeSessions.forEach(session => {
    session.unread_count = 0;
  });
  renderChatList();
  updateChatCounts();
  showToast('All conversations marked as read', 'success');
  closeAllMenus();
}

function filterUnread() {
  if (searchTerm === 'unread') {
    searchTerm = '';
    showToast('Showing all conversations', 'info');
  } else {
    searchTerm = 'unread';
    showToast('Showing unread only', 'info');
  }
  renderChatList();
  closeAllMenus();
}

function sortByRecent() {
  activeSessions.sort((a, b) => {
    const timeA = a.last_message_time ? new Date(a.last_message_time) : new Date(0);
    const timeB = b.last_message_time ? new Date(b.last_message_time) : new Date(0);
    return timeB - timeA;
  });
  renderChatList();
  showToast('Sorted by most recent', 'success');
  closeAllMenus();
}

function logout() {
  if (confirm('Are you sure you want to logout?')) {
    localStorage.removeItem('adminLoggedIn');
    window.location.href = 'index.html';
  }
}

// ===== NEW CHAT MODAL FUNCTIONS =====
function showNewChatOptions() {
  const modal = document.getElementById('newChatModal');
  if (!modal) return;
  
  closeAllMenus();
  modal.style.display = 'flex';
}

function closeNewChatModal() {
  const modal = document.getElementById('newChatModal');
  if (modal) modal.style.display = 'none';
}

function startChatWithTracking() {
  const trackingCode = prompt('Enter tracking code:');
  if (trackingCode) {
    fetch(`backend/check_tracking.php?code=${encodeURIComponent(trackingCode)}`)
      .then(response => response.json())
      .then(data => {
        if (data.exists) {
          createNewChatSession({ tracking_code: trackingCode });
        } else {
          showToast('Tracking code not found', 'error');
        }
      })
      .catch(() => showToast('Error checking tracking code', 'error'));
  }
  closeNewChatModal();
}

function startChatWithCustomer() {
  const customerName = prompt('Enter customer name (optional):');
  createNewChatSession({ user_name: customerName || 'New Customer' });
  closeNewChatModal();
}

function startGroupChat() {
  showToast('Group chat feature coming soon!', 'info');
  closeNewChatModal();
}

async function createNewChatSession(options = {}) {
  try {
    const response = await fetch('backend/create_chat_session.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_token: 'admin_created_' + Date.now(),
        tracking_code: options.tracking_code || null,
        user_name: options.user_name || 'New Customer',
        user_email: null
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showToast('New chat session created', 'success');
      loadChatSessions();
      
      setTimeout(() => {
        selectChat(data.session_id);
      }, 500);
    } else {
      showToast('Failed to create chat session', 'error');
    }
  } catch (error) {
    console.error('Error creating chat:', error);
    showToast('Error creating chat session', 'error');
  }
}

// ===== TOAST NOTIFICATION =====
function showToast(message, type = 'info') {
  const existingToast = document.querySelector('.toast-notification');
  if (existingToast) existingToast.remove();
  
  const toast = document.createElement('div');
  toast.className = `toast-notification ${type}`;
  
  let icon = 'info-circle';
  if (type === 'success') icon = 'check-circle';
  if (type === 'error') icon = 'exclamation-circle';
  
  toast.innerHTML = `
    <i class="fas fa-${icon}"></i>
    <span>${escapeHtml(message)}</span>
  `;
  
  document.body.appendChild(toast);
  
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.animation = 'slideUp 0.3s ease reverse';
      setTimeout(() => {
        if (toast.parentNode) toast.remove();
      }, 300);
    }
  }, 3000);
}

// ===== ENHANCED SEARCH FUNCTIONALITY =====
function filterSessions(sessions, term) {
  if (!term) return sessions;
  
  if (term === 'unread') {
    return sessions.filter(s => s.unread_count > 0);
  }
  
  const lowerTerm = term.toLowerCase();
  return sessions.filter(s => 
    (s.user_name && s.user_name.toLowerCase().includes(lowerTerm)) ||
    (s.tracking_code && s.tracking_code.toLowerCase().includes(lowerTerm))
  );
}

// ===== SIMPLE IMAGE UPLOAD - NO CAPTIONS =====

function triggerImageUpload() {
    document.getElementById('imageUpload').click();
}

async function uploadImage(file) {
    if (!sessionId) {
        alert('Chat session not initialized');
        return;
    }

    // Show uploading message
    const loadingMsg = document.createElement('div');
    loadingMsg.className = 'system-message';
    loadingMsg.id = 'uploadingMsg';
    loadingMsg.innerHTML = '<span><i class="fas fa-spinner fa-spin me-2"></i>Uploading image...</span>';
    document.getElementById('messagesContainer').appendChild(loadingMsg);
    scrollToBottom();

    const formData = new FormData();
    formData.append('image', file);
    formData.append('session_id', sessionId);
    formData.append('sender_type', 'user');

    try {
        const response = await fetch('backend/upload_chat_image.php', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();
        
        // Remove loading message
        const loading = document.getElementById('uploadingMsg');
        if (loading) loading.remove();

        if (data.success) {
            // Display image immediately
            displayImageMessage(data.image_url);
        } else {
            alert('Upload failed: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Upload error:', error);
        const loading = document.getElementById('uploadingMsg');
        if (loading) loading.remove();
        alert('Upload failed. Please try again.');
    }
}

function displayImageMessage(imageUrl) {
    const container = document.getElementById('messagesContainer');
    
    // Hide welcome message
    const welcomeMsg = document.getElementById('welcomeMessage');
    if (welcomeMsg) welcomeMsg.style.display = 'none';
    
    const messageRow = document.createElement('div');
    messageRow.className = 'message-row sent';
    
    const time = new Date().toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    // Construct correct URL
    // If imageUrl starts with 'api/', prepend the base URL
    const fullImageUrl = imageUrl.startsWith('http') 
        ? imageUrl 
        : window.location.origin + '/' + imageUrl;
    
    messageRow.innerHTML = `
        <div class="message-wrapper">
            <img src="${fullImageUrl}" 
                 class="message-image sent" 
                 onclick="previewImage('${fullImageUrl}')" 
                 alt="Shared image"
                 onerror="this.onerror=null; this.src='assets/image-placeholder.png'; console.log('Failed to load:', '${fullImageUrl}');">
            <div class="message-time">${time}</div>
        </div>
    `;
    
    container.appendChild(messageRow);
    scrollToBottom();
}

// File input listener
document.getElementById('imageUpload').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        uploadImage(file);
    }
    this.value = '';
});

// Make functions globally available
window.selectChat = selectChat;
window.sendMessage = sendMessage;
window.sendQuickReply = sendQuickReply;
window.toggleEmojiPicker = toggleEmojiPicker;
window.addEmoji = addEmoji;
window.goBackToList = goBackToList;
window.closeChatWindow = closeChatWindow;
window.refreshCurrentChat = refreshCurrentChat;
window.scrollQuickReplies = scrollQuickReplies;
window.toggleMobileMenu = toggleMobileMenu;
window.showNewChatOptions = showNewChatOptions;
window.closeNewChatModal = closeNewChatModal;
window.startChatWithTracking = startChatWithTracking;
window.startChatWithCustomer = startChatWithCustomer;
window.startGroupChat = startGroupChat;
window.refreshChats = refreshChats;
window.markAllAsRead = markAllAsRead;
window.filterUnread = filterUnread;
window.sortByRecent = sortByRecent;
window.logout = logout;