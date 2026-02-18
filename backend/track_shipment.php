<?php
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");
header("Expires: 0");

// Set content type
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

require_once "db_connect.php";

// Get tracking code from POST request
$tracking_code = isset($_POST['tracking_code']) ? trim($_POST['tracking_code']) : '';

if (empty($tracking_code)) {
    echo json_encode(["success" => false, "error" => "Tracking code is required"]);
    exit;
}

// Simplified query - always show status as 'In Transit' from shipments table
$query = "
    SELECT 
        s.*
    FROM shipments s
    WHERE s.tracking_code = ?
    LIMIT 1
";

$stmt = $conn->prepare($query);
$stmt->bind_param("s", $tracking_code);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows > 0) {
    $shipment = $result->fetch_assoc();
    
    // Format the response - ALWAYS use 'In Transit' status
    $response = [
        "success" => true,
        "shipment" => [
            // Basic Info - ALWAYS 'In Transit'
            "tracking_code" => $shipment['tracking_code'],
            "status" => "In Transit", // Always In Transit
            "last_updated" => $shipment['updated_at'],
            
            // Sender Information
            "sender" => [
                "name" => $shipment['sender_name'] ?: "N/A",
                "address" => $shipment['sender_address'] ?: "N/A",
                "phone" => $shipment['sender_phone'] ?: "N/A"
            ],
            
            // Receiver Information
            "receiver" => [
                "name" => $shipment['receiver_name'] ?: "N/A",
                "address" => $shipment['receiver_address'] ?: "N/A",
                "phone" => $shipment['receiver_phone'] ?: "N/A"
            ],
            
            // Package Details
            "package" => [
                "shipment_method" => $shipment['shipment_method'] ?: "N/A",
                "weight" => $shipment['weight'] ?: "N/A"
            ],
            
            // Delivery Information
            "delivery" => [
                "expected_date" => $shipment['expected_delivery'] ?: "N/A",
                "origin" => $shipment['origin'] ?: "N/A",
                "destination" => $shipment['destination'] ?: "N/A"
            ]
        ]
    ];
    
    echo json_encode($response);
} else {
    echo json_encode(["success" => false, "error" => "Tracking code not found"]);
}

$stmt->close();
$conn->close();
?>