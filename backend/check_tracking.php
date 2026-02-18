<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

require_once "db_connect.php";

$tracking_code = isset($_GET['code']) ? trim($_GET['code']) : '';

if (empty($tracking_code)) {
    echo json_encode(["exists" => false, "error" => "No tracking code provided"]);
    exit;
}

$query = "SELECT COUNT(*) as count FROM shipments WHERE tracking_code = ?";
$stmt = $conn->prepare($query);
$stmt->bind_param("s", $tracking_code);
$stmt->execute();
$result = $stmt->get_result();
$row = $result->fetch_assoc();

echo json_encode([
    "exists" => $row['count'] > 0
]);

$stmt->close();
$conn->close();
?>