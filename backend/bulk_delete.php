<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

require_once "db_connect.php";

$data = json_decode(file_get_contents('php://input'), true);

if (isset($data['tracking_codes'])) {
    $tracking_codes = $data['tracking_codes'];
    $deleted = 0;
    
    foreach ($tracking_codes as $tracking_code) {
        $query = "DELETE FROM shipments WHERE tracking_code = ?";
        $stmt = $conn->prepare($query);
        $stmt->bind_param("s", $tracking_code);
        
        if ($stmt->execute()) {
            $deleted++;
        }
        
        $stmt->close();
    }
    
    echo json_encode([
        "success" => true,
        "message" => "Deleted $deleted shipment(s)",
        "deleted_count" => $deleted
    ]);
} else {
    echo json_encode(["success" => false, "error" => "Tracking codes required"]);
}

$conn->close();
?>