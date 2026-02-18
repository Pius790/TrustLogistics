<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Cache-Control: post-check=0, pre-check=0", false);
header("Pragma: no-cache");

require_once "db_connect.php";

$query = "SELECT * FROM shipments ORDER BY updated_at DESC";
$result = $conn->query($query);

$shipments = [];
if ($result->num_rows > 0) {
    while ($row = $result->fetch_assoc()) {
        $shipments[] = $row;
    }
}

echo json_encode([
    "success" => true,
    "shipments" => $shipments
]);

$conn->close();
?>