
// Simple admin check - Change password to whatever you want

// Global variables
let allShipments = [];
let filteredShipments = [];
let currentPage = 1;
const itemsPerPage = 10;
let selectedShipments = new Set();

// Initialize admin dashboard
document.addEventListener('DOMContentLoaded', function() {
  console.log('Admin dashboard loaded');
  
  // Load shipments
  loadShipments();
  
  // Setup event listeners
  document.getElementById('shipmentSearch').addEventListener('input', filterShipments);
  document.getElementById('statusFilter').addEventListener('change', filterShipments);
  document.getElementById('selectAll').addEventListener('change', toggleSelectAll);
  
  // Setup form submission
  document.getElementById("add-shipment-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleAddShipment(e);
  });
});

// Load shipments from backend
async function loadShipments() {
  try {
    const response = await fetch("backend/get_shipments.php");
    const data = await response.json();
    
    if (data.success) {
      allShipments = data.shipments;
      filteredShipments = [...allShipments];
      renderShipments();
      updateStats();
    } else {
      console.error('Failed to load shipments:', data.error);
      showMessage('error', 'Failed to load shipments');
    }
  } catch (error) {
    console.error('Error loading shipments:', error);
    showMessage('error', 'Network error loading shipments');
  }
}

// Render shipments to table
function renderShipments() {
  const tbody = document.getElementById('shipmentsTableBody');
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const pageShipments = filteredShipments.slice(startIndex, endIndex);
  
  if (pageShipments.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center py-5">
          <i class="fas fa-box-open fa-2x mb-3 opacity-50"></i>
          <p class="opacity-75">No shipments found</p>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = pageShipments.map(shipment => `
    <tr data-id="${shipment.tracking_code}">
      <td>
        <input type="checkbox" class="shipment-checkbox" 
               value="${shipment.tracking_code}"
               ${selectedShipments.has(shipment.tracking_code) ? 'checked' : ''}>
      </td>
      <td>
        <strong class="neon-text">${shipment.tracking_code}</strong>
      </td>
      <td>${shipment.sender_name || 'N/A'}</td>
      <td>${shipment.receiver_name || 'N/A'}</td>
      <td>${shipment.origin || 'N/A'}</td>
      <td>${shipment.destination || 'N/A'}</td>
      <td>
        <span class="status-badge status-${shipment.status.toLowerCase().replace(' ', '-')}">
          ${shipment.status}
        </span>
      </td>
      <td>${formatDate(shipment.expected_delivery)}</td>
      <td>
        <div class="action-buttons">
          <button class="btn-action btn-complete" 
                  onclick="markComplete('${shipment.tracking_code}')"
                  title="Mark as Delivered">
            <i class="fas fa-check"></i>
          </button>
          <button class="btn-action btn-edit" 
                  onclick="editShipment('${shipment.tracking_code}')"
                  title="Edit Shipment">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-action btn-delete" 
                  onclick="deleteShipment('${shipment.tracking_code}')"
                  title="Delete Shipment">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
  
  // Add checkbox event listeners
  document.querySelectorAll('.shipment-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', updateSelection);
  });
  
  // Update pagination info
  updatePaginationInfo();
}

// Filter shipments based on search and status
function filterShipments() {
  const searchTerm = document.getElementById('shipmentSearch').value.toLowerCase();
  const statusFilter = document.getElementById('statusFilter').value;
  
  filteredShipments = allShipments.filter(shipment => {
    const matchesSearch = !searchTerm || 
      shipment.tracking_code.toLowerCase().includes(searchTerm) ||
      shipment.sender_name.toLowerCase().includes(searchTerm) ||
      shipment.receiver_name.toLowerCase().includes(searchTerm);
    
    const matchesStatus = statusFilter === 'all' || shipment.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });
  
  currentPage = 1;
  renderShipments();
}

// Pagination functions
function nextPage() {
  const totalPages = Math.ceil(filteredShipments.length / itemsPerPage);
  if (currentPage < totalPages) {
    currentPage++;
    renderShipments();
  }
}

function previousPage() {
  if (currentPage > 1) {
    currentPage--;
    renderShipments();
  }
}

function updatePaginationInfo() {
  const totalPages = Math.ceil(filteredShipments.length / itemsPerPage);
  document.getElementById('currentPage').textContent = currentPage;
  document.getElementById('showingCount').textContent = 
    Math.min(filteredShipments.length, currentPage * itemsPerPage);
  document.getElementById('totalCount').textContent = filteredShipments.length;
}

// Selection management
function updateSelection(event) {
  const checkbox = event.target;
  const trackingCode = checkbox.value;
  
  if (checkbox.checked) {
    selectedShipments.add(trackingCode);
  } else {
    selectedShipments.delete(trackingCode);
    document.getElementById('selectAll').checked = false;
  }
  
  updateBulkActions();
}

function toggleSelectAll() {
  const selectAll = document.getElementById('selectAll');
  const checkboxes = document.querySelectorAll('.shipment-checkbox');
  
  checkboxes.forEach(checkbox => {
    checkbox.checked = selectAll.checked;
    const trackingCode = checkbox.value;
    
    if (selectAll.checked) {
      selectedShipments.add(trackingCode);
    } else {
      selectedShipments.delete(trackingCode);
    }
  });
  
  updateBulkActions();
}

function updateBulkActions() {
  const bulkActions = document.getElementById('bulkActions');
  const selectedCount = document.getElementById('selectedCount');
  
  selectedCount.textContent = selectedShipments.size;
  
  if (selectedShipments.size > 0) {
    bulkActions.style.display = 'block';
  } else {
    bulkActions.style.display = 'none';
  }
}

function clearSelection() {
  selectedShipments.clear();
  document.getElementById('selectAll').checked = false;
  document.querySelectorAll('.shipment-checkbox').forEach(cb => cb.checked = false);
  updateBulkActions();
}

// Shipment actions
async function markComplete(trackingCode) {
  if (!confirm(`Mark shipment ${trackingCode} as delivered?`)) return;
  
  try {
    const response = await fetch('backend/update_shipment.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tracking_code: trackingCode,
        status: 'Delivered',
        action: 'complete'
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showMessage('success', `Shipment ${trackingCode} marked as delivered`);
      loadShipments(); // Refresh the list
    } else {
      showMessage('error', data.error || 'Failed to update shipment');
    }
  } catch (error) {
    console.error('Error updating shipment:', error);
    showMessage('error', 'Network error updating shipment');
  }
}

async function markSelectedComplete() {
  if (selectedShipments.size === 0) return;
  
  if (!confirm(`Mark ${selectedShipments.size} shipment(s) as delivered?`)) return;
  
  try {
    const response = await fetch('backend/bulk_update.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tracking_codes: Array.from(selectedShipments),
        status: 'Delivered',
        action: 'bulk_complete'
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showMessage('success', `${selectedShipments.size} shipment(s) marked as delivered`);
      selectedShipments.clear();
      loadShipments();
    } else {
      showMessage('error', data.error || 'Failed to update shipments');
    }
  } catch (error) {
    console.error('Error bulk updating:', error);
    showMessage('error', 'Network error updating shipments');
  }
}

async function deleteShipment(trackingCode) {
  if (!confirm(`Delete shipment ${trackingCode}? This action cannot be undone.`)) return;
  
  try {
    const response = await fetch('backend/delete_shipment.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tracking_code: trackingCode })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showMessage('success', `Shipment ${trackingCode} deleted successfully`);
      loadShipments(); // Refresh the list
    } else {
      showMessage('error', data.error || 'Failed to delete shipment');
    }
  } catch (error) {
    console.error('Error deleting shipment:', error);
    showMessage('error', 'Network error deleting shipment');
  }
}

async function deleteSelectedShipments() {
  if (selectedShipments.size === 0) return;
  
  if (!confirm(`Delete ${selectedShipments.size} shipment(s)? This action cannot be undone.`)) return;
  
  try {
    const response = await fetch('backend/bulk_delete.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tracking_codes: Array.from(selectedShipments)
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showMessage('success', `${selectedShipments.size} shipment(s) deleted successfully`);
      selectedShipments.clear();
      loadShipments();
    } else {
      showMessage('error', data.error || 'Failed to delete shipments');
    }
  } catch (error) {
    console.error('Error bulk deleting:', error);
    showMessage('error', 'Network error deleting shipments');
  }
}

function editShipment(trackingCode) {
  // Find the shipment
  const shipment = allShipments.find(s => s.tracking_code === trackingCode);
  if (!shipment) return;
  
  // Populate the form with shipment data
  document.getElementById('sender_name').value = shipment.sender_name || '';
  document.getElementById('sender_address').value = shipment.sender_address || '';
  document.getElementById('sender_phone').value = shipment.sender_phone || '';
  document.getElementById('receiver_name').value = shipment.receiver_name || '';
  document.getElementById('receiver_address').value = shipment.receiver_address || '';
  document.getElementById('receiver_phone').value = shipment.receiver_phone || '';
  document.getElementById('origin').value = shipment.origin || '';
  document.getElementById('destination').value = shipment.destination || '';
  document.getElementById('shipment_method').value = shipment.shipment_method || '';
  document.getElementById('weight').value = shipment.weight || '';
  document.getElementById('expected_delivery').value = shipment.expected_delivery || '';
  
  // Scroll to form
  document.querySelector('#add-shipment-form').scrollIntoView({ behavior: 'smooth' });
  
  // Change form to update mode
  const submitBtn = document.querySelector('#add-shipment-form button[type="submit"]');
  submitBtn.innerHTML = '<i class="fas fa-save me-2"></i> Update Shipment';
  submitBtn.dataset.mode = 'update';
  submitBtn.dataset.trackingCode = trackingCode;
  
  showMessage('info', `Editing shipment ${trackingCode}`);
}

// Handle form submission (add/update)
async function handleAddShipment(e) {
  const formData = new FormData(e.target);
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const isUpdate = submitBtn.dataset.mode === 'update';
  const trackingCode = submitBtn.dataset.trackingCode;
  
  // Show loading
  document.getElementById("response").innerHTML = `
    <div class="text-center py-3">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Loading...</span>
      </div>
      <p class="mt-2 opacity-75">${isUpdate ? 'Updating' : 'Adding'} shipment...</p>
    </div>
  `;

  try {
    const url = isUpdate ? 'backend/update_shipment.php' : 'backend/add_shipment.php';
    const response = await fetch(url, {
      method: "POST",
      body: formData
    });

    const data = await response.json();

    if (data.success) {
      document.getElementById("response").innerHTML = `
        <div class="glass-card-sm p-4" style="border-color: #00ff9d;">
          <div class="success-animation mb-3">
            <i class="fas fa-check-circle fa-3x" style="color: #00ff9d;"></i>
          </div>
          <h5 class="fw-bold mb-2">✅ Shipment ${isUpdate ? 'Updated' : 'Added'} Successfully!</h5>
          <p class="mb-0 opacity-75">
            <strong>Tracking Code:</strong> 
            <span class="neon-text">${data.tracking_code}</span>
          </p>
          ${!isUpdate ? '<p class="small mt-2 opacity-75">Share this code with the recipient for tracking.</p>' : ''}
        </div>
      `;
      
      // Reset form
      e.target.reset();
      
      // Reset button to add mode
      submitBtn.innerHTML = '<i class="fas fa-paper-plane me-2"></i>Add Shipment';
      delete submitBtn.dataset.mode;
      delete submitBtn.dataset.trackingCode;
      
      // Refresh shipments list
      loadShipments();
    } else {
      document.getElementById("response").innerHTML = `
        <div class="glass-card-sm p-4" style="border-color: #ff4757;">
          <i class="fas fa-exclamation-circle fa-2x mb-3" style="color: #ff4757;"></i>
          <h5 class="fw-bold mb-2">❌ Error</h5>
          <p class="mb-0">${data.error || 'An error occurred.'}</p>
        </div>
      `;
    }
  } catch (err) {
    document.getElementById("response").innerHTML = `
      <div class="glass-card-sm p-4" style="border-color: #ff4757;">
        <i class="fas fa-exclamation-triangle fa-2x mb-3" style="color: #ff4757;"></i>
        <h5 class="fw-bold mb-2">❌ Connection Error</h5>
        <p class="mb-0">An error occurred. Please try again.</p>
      </div>
    `;
  }
}

// Utility functions
function refreshShipments() {
  loadShipments();
  showMessage('info', 'Refreshing shipments...');
}

function addNewShipment() {
  // Reset form
  document.getElementById('add-shipment-form').reset();
  
  // Reset button to add mode
  const submitBtn = document.querySelector('#add-shipment-form button[type="submit"]');
  submitBtn.innerHTML = '<i class="fas fa-paper-plane me-2"></i>Add Shipment';
  delete submitBtn.dataset.mode;
  delete submitBtn.dataset.trackingCode;
  
  // Scroll to form
  document.querySelector('#add-shipment-form').scrollIntoView({ behavior: 'smooth' });
}

function updateStats() {
  const total = allShipments.length;
  const delivered = allShipments.filter(s => s.status === 'Delivered').length;
  const active = total - delivered;
  
  document.getElementById("total-shipments").textContent = total;
  document.getElementById("active-shipments").textContent = active;
  document.getElementById("delivered-today").textContent = delivered;
}

function formatDate(dateString) {
  if (!dateString || dateString === 'N/A') return 'N/A';
  try {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
}

function showMessage(type, text) {
  // Create message element
  const message = document.createElement('div');
  message.className = `alert alert-${type} glass-card-sm`;
  message.innerHTML = `
    <div class="d-flex align-items-center">
      <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'} 
         me-2" style="color: ${type === 'success' ? '#00ff9d' : type === 'error' ? '#ff4757' : '#4da3ff'}"></i>
      <span>${text}</span>
    </div>
  `;
  
  // Add to page
  const container = document.querySelector('.container');
  container.insertBefore(message, container.firstChild);
  
  // Remove after 3 seconds
  setTimeout(() => {
    message.remove();
  }, 3000);
}

// Logout function
function adminLogout() {
  sessionStorage.removeItem('adminAuthenticated');
  window.location.href = 'index.html';
}

// Function to open chat dashboard
function openChatDashboard() {
  window.location.href = 'admin_chat.html'; // You'll create this page next
}

// Check for new chat messages periodically
function checkNewChats() {
  fetch('backend/get_admin_chats.php')
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        const activeChats = data.chats.length;
        const unreadCount = data.chats.reduce((sum, chat) => sum + (chat.unread_count || 0), 0);
        
        // Update notification badge
        const notificationBadge = document.getElementById('chatNotificationCount');
        const activeBadge = document.getElementById('activeChatsBadge');
        
        if (unreadCount > 0) {
          notificationBadge.textContent = unreadCount;
          notificationBadge.style.display = 'block';
          activeBadge.style.display = 'inline-block';
          
          // Optional: Show browser notification
          if (Notification.permission === 'granted') {
            new Notification('New Chat Message', {
              body: `You have ${unreadCount} unread message(s)`,
              icon: '/favicon.ico'
            });
          }
        } else {
          notificationBadge.style.display = 'none';
          activeBadge.style.display = 'none';
        }
      }
    })
    .catch(error => console.error('Error checking chats:', error));
}

// Request notification permission on page load
if (Notification && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
  Notification.requestPermission();
}

// Check for new chats every 10 seconds
setInterval(checkNewChats, 10000);

// Also check immediately on page load
document.addEventListener('DOMContentLoaded', checkNewChats);

// Listen for chat unread updates
window.addEventListener('chatUnreadUpdate', function(e) {
  const unreadCount = e.detail.count;
  const notificationBadge = document.getElementById('chatNotificationCount');
  const activeBadge = document.getElementById('activeChatsBadge');
  
  if (notificationBadge) {
    if (unreadCount > 0) {
      notificationBadge.textContent = unreadCount;
      notificationBadge.style.display = 'block';
      if (activeBadge) activeBadge.style.display = 'inline-block';
    } else {
      notificationBadge.style.display = 'none';
      if (activeBadge) activeBadge.style.display = 'none';
    }
  }
});

// Also check localStorage for updates
setInterval(function() {
  const unreadCount = localStorage.getItem('chatUnreadCount');
  if (unreadCount) {
    const notificationBadge = document.getElementById('chatNotificationCount');
    const activeBadge = document.getElementById('activeChatsBadge');
    
    if (notificationBadge) {
      if (parseInt(unreadCount) > 0) {
        notificationBadge.textContent = unreadCount;
        notificationBadge.style.display = 'block';
        if (activeBadge) activeBadge.style.display = 'inline-block';
      } else {
        notificationBadge.style.display = 'none';
        if (activeBadge) activeBadge.style.display = 'none';
      }
    }
  }
}, 1000);

// Make functions globally available
window.refreshShipments = refreshShipments;
window.addNewShipment = addNewShipment;
window.previousPage = previousPage;
window.nextPage = nextPage;
window.markComplete = markComplete;
window.deleteShipment = deleteShipment;
window.editShipment = editShipment;
window.markSelectedComplete = markSelectedComplete;
window.deleteSelectedShipments = deleteSelectedShipments;
window.clearSelection = clearSelection;
window.adminLogout = adminLogout;
