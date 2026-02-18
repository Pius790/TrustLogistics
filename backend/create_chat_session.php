<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");

require_once "db_connect.php";

$data = json_decode(file_get_contents('php://input'), true);

$user_token = $data['user_token'] ?? '';
$tracking_code = $data['tracking_code'] ?? null;
$user_name = $data['user_name'] ?? 'Guest';
$user_email = $data['user_email'] ?? null;

if (empty($user_token)) {
    echo json_encode(["success" => false, "error" => "User token required"]);
    exit;
}

// Check for existing active session
$check_query = "SELECT session_id FROM chat_sessions 
                WHERE user_id = ? AND status = 'active' 
                ORDER BY created_at DESC LIMIT 1";
$check_stmt = $conn->prepare($check_query);
$check_stmt->bind_param("s", $user_token);
$check_stmt->execute();
$check_result = $check_stmt->get_result();

if ($check_result->num_rows > 0) {
    // Return existing session
    $row = $check_result->fetch_assoc();
    echo json_encode([
        "success" => true,
        "session_id" => $row['session_id'],
        "existing" => true
    ]);
} else {
    // Create new session
    $session_id = 'chat_' . uniqid() . '_' . bin2hex(random_bytes(4));
    
    $insert_query = "INSERT INTO chat_sessions 
                     (session_id, user_id, user_name, user_email, tracking_code, status) 
                     VALUES (?, ?, ?, ?, ?, 'active')";
    $insert_stmt = $conn->prepare($insert_query);
    $insert_stmt->bind_param("sssss", $session_id, $user_token, $user_name, $user_email, $tracking_code);
    
    if ($insert_stmt->execute()) {
        // Create admin notification
        $notify_query = "INSERT INTO admin_notifications (session_id, notification_type) VALUES (?, 'new_chat')";
        $notify_stmt = $conn->prepare($notify_query);
        $notify_stmt->bind_param("s", $session_id);
        $notify_stmt->execute();
        $notify_stmt->close();
        
        // Add system welcome message
        $welcome_query = "INSERT INTO chat_messages (session_id, sender_type, message) 
                          VALUES (?, 'system', 'Welcome to Trusted Delivery Support! How can we help you today?')";
        $welcome_stmt = $conn->prepare($welcome_query);
        $welcome_stmt->bind_param("s", $session_id);
        $welcome_stmt->execute();
        $welcome_stmt->close();
        
        echo json_encode([
            "success" => true,
            "session_id" => $session_id,
            "existing" => false
        ]);
    } else {
        echo json_encode(["success" => false, "error" => "Failed to create session"]);
    }
    
    $insert_stmt->close();
}

$check_stmt->close();
$conn->close();
?>