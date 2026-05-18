<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");

require_once "db_connect.php";

// Remove ALL limits
ini_set('upload_max_filesize', '0');
ini_set('post_max_size', '0');
ini_set('max_execution_time', '0');
ini_set('memory_limit', '-1');

// CORRECT PATH - based on your folder structure
// Your file is at: project_root/api/upload_chat_image.php
// Uploads should go to: project_root/api/uploads/chat_images/
$upload_dir = __DIR__ . "/uploads/chat_images/";

// Create directory if it doesn't exist
if (!file_exists($upload_dir)) {
    mkdir($upload_dir, 0777, true);
}

// Get data
$session_id = $_POST['session_id'] ?? '';
$sender_type = $_POST['sender_type'] ?? '';

if (empty($session_id) || empty($sender_type)) {
    echo json_encode(["success" => false, "error" => "Session ID and sender type required"]);
    exit;
}

// Check file
if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
    echo json_encode(["success" => false, "error" => "No file uploaded or upload error"]);
    exit;
}

$file = $_FILES['image'];

// Generate filename
$extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
if (empty($extension)) {
    $extension = 'jpg'; // default
}

$filename = uniqid() . '_' . time() . '.' . $extension;
$filepath = $upload_dir . $filename;

// Move file
if (move_uploaded_file($file['tmp_name'], $filepath)) {
    // Set permissions
    chmod($filepath, 0644);
    
    // CORRECT URL PATH for web access
    // This should be relative to your website root
  $image_url = 'backend/uploads/chat_images/' . $filename;
    
    // Save to database - NO CAPTION
    $query = "INSERT INTO chat_messages (session_id, sender_type, message_type, image_url, message, created_at) 
              VALUES (?, ?, 'image', ?, '', NOW())";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("ssss", $session_id, $sender_type, $image_url);
    
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true,
            "message_id" => $stmt->insert_id,
            "image_url" => $image_url,
            "file_size" => $file['size']
        ]);
    } else {
        echo json_encode(["success" => false, "error" => "Database error"]);
    }
    
    $stmt->close();
} else {
    echo json_encode(["success" => false, "error" => "Failed to save file"]);
}

$conn->close();
?>