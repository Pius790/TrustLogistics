<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");

require_once "db_connect.php";

$data = json_decode(file_get_contents('php://input'), true);

$session_id = $data['session_id'] ?? '';
$message = $data['message'] ?? '';
$sender_type = $data['sender_type'] ?? 'user';

if (empty($session_id) || empty($message)) {
    echo json_encode(["success" => false, "error" => "Session ID and message required"]);
    exit;
}

// Insert message
$insert_query = "INSERT INTO chat_messages (session_id, sender_type, message) VALUES (?, ?, ?)";
$insert_stmt = $conn->prepare($insert_query);
$insert_stmt->bind_param("sss", $session_id, $sender_type, $message);

if ($insert_stmt->execute()) {
    $message_id = $insert_stmt->insert_id;
    
    // Update session last activity
    $update_query = "UPDATE chat_sessions SET last_activity = NOW() WHERE session_id = ?";
    $update_stmt = $conn->prepare($update_query);
    $update_stmt->bind_param("s", $session_id);
    $update_stmt->execute();
    $update_stmt->close();
    
    // If user sent message, notify admin
    if ($sender_type === 'user') {
        $notify_query = "INSERT INTO admin_notifications (session_id, notification_type) VALUES (?, 'new_message')";
        $notify_stmt = $conn->prepare($notify_query);
        $notify_stmt->bind_param("s", $session_id);
        $notify_stmt->execute();
        $notify_stmt->close();
    }
    
    echo json_encode([
        "success" => true,
        "message_id" => $message_id,
        "created_at" => date('Y-m-d H:i:s')
    ]);
} else {
    echo json_encode(["success" => false, "error" => "Failed to send message"]);
}

$insert_stmt->close();
$conn->close();
?>