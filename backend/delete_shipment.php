<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

require_once "db_connect.php";

$data = json_decode(file_get_contents('php://input'), true);

if (isset($data['tracking_code'])) {
    $tracking_code = $data['tracking_code'];
    
    // Delete from shipments table
    $query = "DELETE FROM shipments WHERE tracking_code = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("s", $tracking_code);
    
    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Shipment deleted"]);
    } else {
        echo json_encode(["success" => false, "error" => "Failed to delete shipment"]);
    }
    
    $stmt->close();
} else {
    echo json_encode(["success" => false, "error" => "Tracking code required"]);
}

$conn->close();
?>