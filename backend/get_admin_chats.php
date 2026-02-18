<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

require_once "db_connect.php";

// Get all active chats with latest message
$query = "SELECT cs.*, 
          (SELECT message FROM chat_messages WHERE session_id = cs.session_id ORDER BY created_at DESC LIMIT 1) as last_message,
          (SELECT created_at FROM chat_messages WHERE session_id = cs.session_id ORDER BY created_at DESC LIMIT 1) as last_message_time,
          (SELECT COUNT(*) FROM chat_messages WHERE session_id = cs.session_id AND sender_type = 'user' AND is_read = 0) as unread_count
          FROM chat_sessions cs
          WHERE cs.status = 'active'
          ORDER BY cs.last_activity DESC";

$result = $conn->query($query);

$chats = [];
while ($row = $result->fetch_assoc()) {
    $chats[] = [
        'session_id' => $row['session_id'],
        'user_name' => $row['user_name'],
        'tracking_code' => $row['tracking_code'],
        'last_message' => $row['last_message'],
        'last_message_time' => $row['last_message_time'],
        'unread_count' => $row['unread_count'],
        'created_at' => $row['created_at']
    ];
}

echo json_encode([
    "success" => true,
    "chats" => $chats,
    "count" => count($chats)
]);

$conn->close();
?>