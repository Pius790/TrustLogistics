<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

require_once "db_connect.php";

$data = json_decode(file_get_contents('php://input'), true);

if (isset($data['tracking_codes']) && isset($data['status'])) {
    $tracking_codes = $data['tracking_codes'];
    $status = $data['status'];
    $updated = 0;
    
    foreach ($tracking_codes as $tracking_code) {
        $query = "UPDATE shipments SET status = ?, updated_at = NOW() WHERE tracking_code = ?";
        $stmt = $conn->prepare($query);
        $stmt->bind_param("ss", $status, $tracking_code);
        
        if ($stmt->execute()) {
            // Also update tracking_code table
            $tracking_query = "INSERT INTO tracking_code (tracking_code, status, updated_at) VALUES (?, ?, NOW())";
            $tracking_stmt = $conn->prepare($tracking_query);
            $tracking_stmt->bind_param("ss", $tracking_code, $status);
            $tracking_stmt->execute();
            $tracking_stmt->close();
            
            $updated++;
        }
        
        $stmt->close();
    }
    
    echo json_encode([
        "success" => true,
        "message" => "Updated $updated shipment(s)",
        "updated_count" => $updated
    ]);
} else {
    echo json_encode(["success" => false, "error" => "Missing required fields"]);
}

$conn->close();
?>