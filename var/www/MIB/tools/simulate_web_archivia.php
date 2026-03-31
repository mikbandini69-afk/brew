<?php
// Simula una richiesta web autenticata a /dam/archivia/<asset_id>
// Uso: php simulate_web_archivia.php <asset_filename> <action>
// action: check|versioning|overwrite

chdir(__DIR__ . '/..');
// Ensure a default REQUEST_METHOD to avoid warnings from inc/config.php
if (!isset($_SERVER['REQUEST_METHOD'])) $_SERVER['REQUEST_METHOD'] = 'GET';
require_once __DIR__ . '/../inc/db.php';
require_once __DIR__ . '/../inc/config.php';

$filename = $argv[1] ?? null;
action:
$action = $argv[2] ?? 'check';
if (!$filename) {
    echo "Usage: php simulate_web_archivia.php <asset_filename> [versioning|overwrite|check]\n";
    exit(1);
}

// find asset id in progetti_assets
$conn = get_db();
$stmt = $conn->prepare("SELECT id, elemento_id FROM progetti_assets WHERE filename = ? OR original_filename = ? LIMIT 1");
$stmt->bind_param("ss", $filename, $filename);
$stmt->execute();
$stmt->bind_result($asset_id, $elemento_id);
$found = $stmt->fetch();
$stmt->close();
$conn->close();

if (!$found) {
    echo "Asset not found in DB for filename '$filename'\n";
    exit(1);
}

// Prepare environment
$_SERVER['REQUEST_METHOD'] = ($action === 'check') ? 'GET' : 'POST';
$_SERVER['REQUEST_URI'] = '/dam/archivia/' . $asset_id;
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
$_SERVER['HTTP_X_REQUESTED_WITH'] = 'XMLHttpRequest';

// Start session and set user
if (session_status() !== PHP_SESSION_ACTIVE) session_start();
$_SESSION['user_id'] = 1; // admin
$_SESSION['role_id'] = 1;
// ensure CSRF token exists
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));

// Set CSRF header for POST
$_SERVER['HTTP_X_CSRF_TOKEN'] = $_SESSION['csrf'];

// Set GET/POST vars
$_GET['asset_id'] = $asset_id;
if ($action === 'versioning') {
    $_POST['asset_id'] = $asset_id;
    $_POST['versioning'] = '1';
    $_POST['csrf'] = $_SESSION['csrf'];
} elseif ($action === 'overwrite') {
    $_POST['asset_id'] = $asset_id;
    $_POST['overwrite'] = '1';
    $_POST['csrf'] = $_SESSION['csrf'];
}

// Include the handler and capture output
ob_start();
require __DIR__ . '/../inc/dam/dam_archivia.php';
$contents = ob_get_clean();

// Show log tail and output
echo "--- Handler output ---\n";
echo $contents ?: "(no output)\n";

echo "\n--- Last log entries ---\n";
echo shell_exec('tail -n 200 logs/dam_archivia_debug.log');
