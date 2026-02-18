// ===== MAIN TRACKING LOGIC =====
const trackingInput = document.getElementById("tracking-code");
const checkStatusBtn = document.getElementById("check-status-btn");
const trackingResult = document.getElementById("tracking-result");

console.log("Tracking elements:", {
  input: trackingInput,
  button: checkStatusBtn,
  result: trackingResult
});

if (checkStatusBtn && trackingInput && trackingResult) {
  checkStatusBtn.addEventListener("click", async () => {
    const code = trackingInput.value.trim();

    if (!code) {
      trackingResult.innerHTML = `<div class="alert alert-danger">⚠️ Please enter a tracking code.</div>`;
      return;
    }

    try {
      // Show loading
      trackingResult.innerHTML = `
        <div class="text-center py-4">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
          <p class="mt-2 opacity-75">Tracking package...</p>
        </div>
      `;

      const response = await fetch("backend/track_shipment.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "tracking_code=" + encodeURIComponent(code),
      });

      const data = await response.json();

      if (!data.success) {
        trackingResult.innerHTML = `<div class="alert alert-danger">${data.error}</div>`;
      } else {
        const s = data.shipment;
        
        // Save to recent tracking
        saveToRecent(code);
        
        // Display results in the simplified format
        trackingResult.innerHTML = createTrackingDisplay(s, code);
      }
    } catch (err) {
      console.error("Tracking error:", err);
      trackingResult.innerHTML = `<div class="alert alert-danger">Error connecting to server.</div>`;
    }
  });
  
  // Add Enter key support
  trackingInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      checkStatusBtn.click();
    }
  });
} else {
  console.error("One or more tracking elements not found!");
}

// ===== HELPER FUNCTIONS =====


function createTrackingDisplay(shipment, trackingCode) {
  const formattedDate = formatDate(shipment.last_updated);
  
  return `
    <div class="tracking-result">
      <!-- Status Header - ALWAYS 'In Transit' -->
      <div class="glass-card p-4 mb-4">
        <div class="d-flex justify-content-between align-items-center">
          <div>
            <h3 class="mb-2">Tracking: <span class="neon-text">${trackingCode}</span></h3>
            <div class="d-flex align-items-center gap-3">
              <span class="badge bg-primary fs-6">In Transit</span>
              <span class="opacity-75">Updated: ${formattedDate}</span>
            </div>
          </div>
          <button onclick="redirectToStatusPage('${trackingCode}')" class="btn neon-btn-primary">
            <i class="fas fa-external-link-alt me-2"></i> View Full Details
          </button>
        </div>
      </div>
      
      <!-- Rest of the display remains the same -->
      <div class="row">
        <!-- Sender Information -->
        <div class="col-lg-6 mb-4">
          <div class="glass-card h-100 p-4">
            <h4 class="mb-4 border-bottom pb-2">
              <i class="fas fa-user me-2"></i>Sender Information
            </h4>
            <div class="info-item mb-3">
              <strong>Name:</strong>
              <p class="mb-0">${shipment.sender.name}</p>
            </div>
            <div class="info-item mb-3">
              <strong>Address:</strong>
              <p class="mb-0">${shipment.sender.address}</p>
            </div>
            <div class="info-item">
              <strong>Phone:</strong>
              <p class="mb-0">${shipment.sender.phone}</p>
            </div>
          </div>
        </div>
        
        <!-- Receiver Information -->
        <div class="col-lg-6 mb-4">
          <div class="glass-card h-100 p-4">
            <h4 class="mb-4 border-bottom pb-2">
              <i class="fas fa-user-friends me-2"></i>Receiver Information
            </h4>
            <div class="info-item mb-3">
              <strong>Name:</strong>
              <p class="mb-0">${shipment.receiver.name}</p>
            </div>
            <div class="info-item mb-3">
              <strong>Address:</strong>
              <p class="mb-0">${shipment.receiver.address}</p>
            </div>
            <div class="info-item">
              <strong>Phone:</strong>
              <p class="mb-0">${shipment.receiver.phone}</p>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Package Details -->
      <div class="glass-card p-4 mb-4">
        <h4 class="mb-4">
          <i class="fas fa-box me-2"></i>Package Details
        </h4>
        <div class="row">
          <div class="col-md-6 mb-3">
            <div class="info-item">
              <strong>Shipment Method:</strong>
              <p class="mb-0">${shipment.package.shipment_method}</p>
            </div>
          </div>
          <div class="col-md-6 mb-3">
            <div class="info-item">
              <strong>Weight:</strong>
              <p class="mb-0">${shipment.package.weight}</p>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Delivery Information -->
      <div class="glass-card p-4">
        <h4 class="mb-4">
          <i class="fas fa-shipping-fast me-2"></i>Delivery Information
        </h4>
        <div class="row">
          <div class="col-md-4 mb-3">
            <div class="info-item">
              <strong>Origin:</strong>
              <p class="mb-0">${shipment.delivery.origin}</p>
            </div>
          </div>
          <div class="col-md-4 mb-3">
            <div class="info-item">
              <strong>Destination:</strong>
              <p class="mb-0">${shipment.delivery.destination}</p>
            </div>
          </div>
          <div class="col-md-4 mb-3">
            <div class="info-item">
              <strong>Expected Delivery:</strong>
              <p class="mb-0">${formatDate(shipment.delivery.expected_date)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Format date for display
function formatDate(dateString) {
  if (!dateString || dateString === 'N/A') return 'N/A';
  
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } catch {
    return dateString;
  }
}

// Load recent tracking from localStorage
function loadRecentTracking() {
  const recentList = document.getElementById("recent-tracking-list");
  if (!recentList) return;
  
  const recent = JSON.parse(localStorage.getItem("recentTracking") || "[]");
  
  if (recent.length === 0) {
    recentList.innerHTML = '<p class="opacity-75">No recent tracking</p>';
    return;
  }
  
  recentList.innerHTML = recent.slice(0, 5).map(code => `
    <span class="recent-tag" onclick="setTrackingCode('${code}')">
      ${code}
    </span>
  `).join("");
}

// Set tracking code in input field
function setTrackingCode(code) {
  if (trackingInput) {
    trackingInput.value = code;
    trackingInput.focus();
  }
}

// Save tracking code to recent list
function saveToRecent(code) {
  let recent = JSON.parse(localStorage.getItem("recentTracking") || "[]");
  
  // Remove if already exists
  recent = recent.filter(c => c !== code);
  
  // Add to beginning
  recent.unshift(code);
  
  // Keep only last 10
  recent = recent.slice(0, 10);
  
  localStorage.setItem("recentTracking", JSON.stringify(recent));
  loadRecentTracking();
}

// Redirect to status page
function redirectToStatusPage(trackingCode) {
  window.location.href = `status.html?code=${encodeURIComponent(trackingCode)}`;
}

// Initialize when page loads
document.addEventListener("DOMContentLoaded", function() {
  console.log("Page loaded, initializing tracking...");
  loadRecentTracking();
});

// Make functions globally available
window.setTrackingCode = setTrackingCode;
window.redirectToStatusPage = redirectToStatusPage;


