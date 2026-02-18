<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");

require_once "db_connect.php";

$data = json_decode(file_get_contents('php://input'), true);
$session_id = $data['session_id'] ?? '';

if (empty($session_id)) {
    echo json_encode(["success" => false, "error" => "Session ID required"]);
    exit;
}

// Mark all user messages as read in this session
$query = "UPDATE chat_messages SET is_read = 1 
          WHERE session_id = ? AND sender_type = 'user' AND is_read = 0";
$stmt = $conn->prepare($query);
$stmt->bind_param("s", $session_id);
$stmt->execute();
$affected_rows = $stmt->affected_rows;

// Also update admin_notifications
$notify_query = "UPDATE admin_notifications SET is_read = 1 
                 WHERE session_id = ? AND is_read = 0";
$notify_stmt = $conn->prepare($notify_query);
$notify_stmt->bind_param("s", $session_id);
$notify_stmt->execute();

echo json_encode([
    "success" => true, 
    "marked_read" => $affected_rows,
    "message" => "Messages marked as read"
]);

$stmt->close();
$notify_stmt->close();
$conn->close();
?>