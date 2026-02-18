<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");
header("Expires: 0");

require_once "db_connect.php";

// Get form data
$sender_name = $_POST['sender_name'] ?? '';
$receiver_name = $_POST['receiver_name'] ?? '';
$origin = $_POST['origin'] ?? '';
$destination = $_POST['destination'] ?? '';
$expected_delivery = $_POST['expected_delivery'] ?? '';

// New fields with default values
$sender_address = $_POST['sender_address'] ?? 'Not specified';
$sender_phone = $_POST['sender_phone'] ?? 'Not specified';
$receiver_address = $_POST['receiver_address'] ?? 'Not specified';
$receiver_phone = $_POST['receiver_phone'] ?? 'Not specified';
$shipment_method = $_POST['shipment_method'] ?? 'Standard Shipping';
$weight = $_POST['weight'] ?? 'Not specified';

// Validate required fields
if (empty($sender_name) || empty($receiver_name) || empty($origin) || empty($destination) || empty($expected_delivery)) {
    echo json_encode(["success" => false, "error" => "All required fields must be filled"]);
    exit;
}

// Generate unique tracking code
$tracking_code = 'TD' . strtoupper(bin2hex(random_bytes(5)));

// Insert into shipments table - ALWAYS set status to 'In Transit'
$query = "INSERT INTO shipments (
    tracking_code, sender_name, sender_address, sender_phone, 
    receiver_name, receiver_address, receiver_phone, 
    origin, destination, shipment_method, weight,  
    expected_delivery, status, updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'In Transit', NOW())";

$stmt = $conn->prepare($query);
$stmt->bind_param(
    "ssssssssssss", 
    $tracking_code, $sender_name, $sender_address, $sender_phone,
    $receiver_name, $receiver_address, $receiver_phone,
    $origin, $destination, $shipment_method, $weight,
    $expected_delivery
);

if ($stmt->execute()) {
    // Insert initial tracking record - ALWAYS set status to 'In Transit'
    $tracking_query = "INSERT INTO tracking_code (tracking_code, status, updated_at) VALUES (?, 'In Transit', NOW())";
    $tracking_stmt = $conn->prepare($tracking_query);
    $tracking_stmt->bind_param("s", $tracking_code);
    $tracking_stmt->execute();
    $tracking_stmt->close();
    
    echo json_encode([
        "success" => true,
        "tracking_code" => $tracking_code,
        "message" => "Shipment added successfully"
    ]);
} else {
    echo json_encode(["success" => false, "error" => "Failed to add shipment: " . $stmt->error]);
}

$stmt->close();
$conn->close();
?>