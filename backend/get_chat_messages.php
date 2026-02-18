<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");

require_once "db_connect.php";

$session_id = isset($_GET['session_id']) ? $_GET['session_id'] : '';
$after_id = isset($_GET['after']) ? intval($_GET['after']) : 0;

// Log for debugging
error_log("get_chat_messages.php - Session: $session_id, After: $after_id");

if (empty($session_id)) {
    echo json_encode(["success" => false, "error" => "Session ID required"]);
    exit;
}

// First, check if session exists
$check_query = "SELECT * FROM chat_sessions WHERE session_id = ?";
$check_stmt = $conn->prepare($check_query);
$check_stmt->bind_param("s", $session_id);
$check_stmt->execute();
$check_result = $check_stmt->get_result();

if ($check_result->num_rows === 0) {
    error_log("get_chat_messages.php - Session not found: $session_id");
    echo json_encode(["success" => false, "error" => "Session not found"]);
    $check_stmt->close();
    $conn->close();
    exit;
}
$check_stmt->close();

// Get messages
if ($after_id > 0) {
    $query = "SELECT * FROM chat_messages 
              WHERE session_id = ? AND id > ?
              ORDER BY created_at ASC";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("si", $session_id, $after_id);
} else {
    $query = "SELECT * FROM chat_messages 
              WHERE session_id = ?
              ORDER BY created_at ASC";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("s", $session_id);
}

$stmt->execute();
$result = $stmt->get_result();

$messages = [];
while ($row = $result->fetch_assoc()) {
    $messages[] = [
        'id' => (int)$row['id'],
        'session_id' => $row['session_id'],
        'sender_type' => $row['sender_type'],
        'message' => $row['message'],
        'is_read' => (bool)$row['is_read'],
        'created_at' => $row['created_at']
    ];
}

error_log("get_chat_messages.php - Found " . count($messages) . " messages");

// If this is initial load (after_id = 0), mark admin messages as read
if ($after_id == 0) {
    $update_query = "UPDATE chat_messages SET is_read = 1 
                     WHERE session_id = ? AND sender_type = 'admin' AND is_read = 0";
    $update_stmt = $conn->prepare($update_query);
    $update_stmt->bind_param("s", $session_id);
    $update_stmt->execute();
    $update_stmt->close();
}

echo json_encode([
    "success" => true,
    "messages" => $messages,
    "count" => count($messages)
]);

$stmt->close();
$conn->close();
?>