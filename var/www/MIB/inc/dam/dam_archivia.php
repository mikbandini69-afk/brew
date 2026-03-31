<?php
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../permessi.php';
require_once __DIR__ . '/../asset_paths.php';
require_once __DIR__ . '/../csrf.php';

require_login();
csrf_check();
 

$asset_id = $_GET['asset_id'] ?? $_POST['asset_id'] ?? null;
if (!$asset_id) {
    error_page('ERRORE: asset_id mancante', 'Errore');
    exit;
}

// Detect if the request expects JSON (AJAX) by headers
$is_json = (isset($_SERVER['HTTP_X_REQUESTED_WITH']) && $_SERVER['HTTP_X_REQUESTED_WITH'] === 'XMLHttpRequest')
    || (isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false);

$conn = get_db();
// 1. Recupera dati asset
$stmt = $conn->prepare("SELECT pa.filename, pa.original_filename, pa.elemento_id, e.progetto_id, p.cliente_id, e.tipo, pa.stato, pa.archiviato FROM progetti_assets pa JOIN progetti_elementi e ON pa.elemento_id = e.id JOIN progetti p ON e.progetto_id = p.id WHERE pa.id = ?");
$stmt->bind_param("i", $asset_id);
$stmt->execute();
$stmt->bind_result($filename, $original_filename, $elemento_id, $progetto_id, $cliente_id, $tipo, $stato, $archiviato);

if (!$stmt->fetch()) {
    $stmt->close(); $conn->close();
    error_page('ERRORE: Asset non trovato', 'Errore');
    exit;
}
$stmt->close();


// Controllo permesso utente sul cliente
if (!user_can_access_cliente($cliente_id)) {
    $conn->close();
    error_page('Non sei abilitato ad archiviare asset per questo cliente.', 'Errore');
    exit;
}

// Controllo permesso archiviazione (permesso 6:6), admin esclusi
if (!is_admin() && !has_permesso_id(6, 6)) {
    $conn->close();
    error_page('Non hai i permessi necessari per archiviare asset', 'Errore');
    exit;
}

if ($stato !== 'approvato') {
    $conn->close();
    error_page('ERRORE: Asset non archiviabile', 'Errore');
    exit;
}
if ($archiviato == 1) {
    // asset già marcato come archiviato; procediamo comunque se richiesta esplicita
}

// 2. Recupera nome progetto
$stmt = $conn->prepare("SELECT nome FROM progetti WHERE id = ?");
$stmt->bind_param("i", $progetto_id);
$stmt->execute();
$stmt->bind_result($progetto_nome);
if (!$stmt->fetch()) {
    $stmt->close(); $conn->close();
    error_page('ERRORE: Progetto non trovato', 'Errore');
    exit;
}
$stmt->close();

// 3. Cerca o crea dam_elementi
$stmt = $conn->prepare("SELECT id FROM dam_elementi WHERE nome = ? AND cliente_id = ? AND progetto_id = ?");
$stmt->bind_param("sii", $progetto_nome, $cliente_id, $progetto_id);
$stmt->execute();
$stmt->bind_result($elemento_id_dam);
if (!$stmt->fetch()) {
    $stmt->close();
    $stmt = $conn->prepare("INSERT INTO dam_elementi (nome, descrizione, cliente_id, progetto_id) VALUES (?, '', ?, ?)");
    $stmt->bind_param("sii", $progetto_nome, $cliente_id, $progetto_id);
    if (!$stmt->execute()) {
        $stmt->close(); $conn->close();
        error_page('ERRORE: Errore creazione dam_elementi', 'Errore');
        exit;
    }
    $elemento_id_dam = $stmt->insert_id;
    $stmt->close();
} else {
    $stmt->close();
}

// 4. Costruisci path destinazione
$dam_base = __DIR__ . '/../../static/dam/';
$cliente_dir = $dam_base . $cliente_id;
if (!is_dir($cliente_dir)) mkdir($cliente_dir, 0775, true);
$elemento_dir = $cliente_dir . '/' . $elemento_id_dam;
if (!is_dir($elemento_dir)) mkdir($elemento_dir, 0775, true);
$dest = $elemento_dir . '/' . $filename;

// Controllo se esiste già un file con lo stesso nome nello stesso elemento DAM
// Se è una richiesta POST con action (versioning/overwrite) lasciamo proseguire,
// altrimenti mostriamo la pagina di scelta.
if (file_exists($dest) && !(isset($_POST['versioning']) || isset($_POST['overwrite']))) {
    $is_json = (isset($_SERVER['HTTP_X_REQUESTED_WITH']) && $_SERVER['HTTP_X_REQUESTED_WITH'] === 'XMLHttpRequest') || (isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false);
    if ($is_json) {
        header('Content-Type: application/json');
        echo json_encode([
            'status' => 'conflict',
            'message' => 'File already exists',
            'filename' => $filename,
            'asset_id' => $asset_id
        ]);
        exit;
    }

    $csrf_field = csrf_input();
    $safe_name = htmlspecialchars($filename, ENT_QUOTES, 'UTF-8');
    // Pagina di conflitto: offriamo pulsanti che inviano la POST via AJAX
    echo '<!DOCTYPE html><html><head><meta charset="utf-8"><title>File già presente</title></head><body>';
    echo '<h2>Il file "' . $safe_name . '" esiste già in questo elemento DAM.</h2>';
    echo '<div id="conflictActions">';
    // Rendiamo i pulsanti di conflitto `submit` per fornire un fallback senza JS
    $action_uri = htmlspecialchars($_SERVER['REQUEST_URI'] ?? '');
    echo '<form id="frm_version" method="post" action="' . $action_uri . '" style="display:inline-block;margin-right:10px;">' . $csrf_field;
    echo '<input type="hidden" name="asset_id" value="' . htmlspecialchars($asset_id) . '">';
    echo '<input type="hidden" name="versioning" value="1">';
    echo '<button id="btn_version" type="submit">Crea nuova versione (_v2)</button>';
    echo '</form>';
    echo '<form id="frm_overwrite" method="post" action="' . $action_uri . '" style="display:inline-block;">' . $csrf_field;
    echo '<input type="hidden" name="asset_id" value="' . htmlspecialchars($asset_id) . '">';
    echo '<input type="hidden" name="overwrite" value="1">';
    echo '<button id="btn_overwrite" type="submit">Sovrascrivi il file</button>';
    echo '</form>';
    echo '</div>';
    // JS: invia AJAX invece di navigare via GET; include token dal campo hidden
    echo "<script>
    (function(){
        function sendForm(form){
            var fd = new FormData(form);
            var tokenEl = form.querySelector('input[name=\"csrf\"]');
            var token = tokenEl ? tokenEl.value : '';
            fetch(window.location.pathname, {
                method: 'POST',
                body: fd,
                headers: {'X-Requested-With':'XMLHttpRequest', 'X-CSRF-TOKEN': token},
                credentials: 'same-origin'
            }).then(function(r){
                try { return r.json(); } catch(e){ return r.text(); }
            }).then(function(data){
                if (data && data.status === 'conflict'){
                    alert('File ancora in conflitto: ' + (data.message || data.filename || ''));
                } else if (data && data.redirect){
                    window.location = data.redirect;
                } else {
                    window.location.reload();
                }
            }).catch(function(){ window.location.reload(); });
        }
        var vbtn = document.getElementById('btn_version');
        var obtn = document.getElementById('btn_overwrite');
        if (vbtn){ vbtn.addEventListener('click', function(e){ sendForm(document.getElementById('frm_version')); }); }
        if (obtn){ obtn.addEventListener('click', function(e){ if (!confirm('Sovrascrivere il file?')) return; sendForm(document.getElementById('frm_overwrite')); }); }
    })();
    </script>";
    echo '</body></html>';
    exit;
}

// Salva il percorso sorgente originale prima di eventuale rinomina per versioning
$src_original = asset_fs_path($cliente_id, $progetto_id, $elemento_id, $filename);

// Gestione versioning se richiesto
// Gestione versioning se richiesto: trova il prossimo suffisso libero (_v2, _v3, ...)
if (isset($_POST['versioning']) && $_POST['versioning'] == '1') {
    $ext = pathinfo($filename, PATHINFO_EXTENSION);
    $base = pathinfo($filename, PATHINFO_FILENAME);
    $i = 2;
    do {
        $candidate = $base . '_v' . $i . ($ext ? '.' . $ext : '');
        $i++;
    } while (file_exists($elemento_dir . '/' . $candidate));
    $filename = $candidate;
    $dest = $elemento_dir . '/' . $filename;
}

// 5. Copia asset e genera thumbnail
// Usa sempre il file sorgente originale (non il nome eventualmente modificato per il versioning)
$src = $src_original;
if (!file_exists($src)) {
    $conn->close();
    error_page('ERRORE: File sorgente non trovato', 'Errore');
    exit;
}
// Se richiesta sovrascrittura, rimuovi il file di destinazione prima della copia
if (isset($_POST['overwrite']) && $_POST['overwrite'] == '1' && file_exists($dest)) {
    @unlink($dest);
    // rimuovi anche la thumbnail esistente
    $old_thumb = $elemento_dir . '/thumbs/' . pathinfo($dest, PATHINFO_FILENAME) . '.png';
    if (file_exists($old_thumb)) @unlink($old_thumb);
    // rimuovi eventuale record esistente in DB per evitare duplicati
    try {
        $del = $conn->prepare("DELETE FROM dam_assets WHERE elemento_id = ? AND filename = ?");
        $del->bind_param("is", $elemento_id_dam, $filename);
        $del->execute();
        $del->close();
    } catch (Exception $e) {}
}

    if (!copy($src, $dest)) {
    $conn->close();
    error_page('ERRORE: Errore copia file', 'Errore');
    exit;
}

$thumbs_dir = $elemento_dir . '/thumbs';
if (!is_dir($thumbs_dir)) mkdir($thumbs_dir, 0775, true);
try {
    $ext = strtolower(pathinfo($dest, PATHINFO_EXTENSION));
    $thumb_name = pathinfo($dest, PATHINFO_FILENAME) . '.png';
    $thumb_path = $thumbs_dir . '/' . $thumb_name;
    if (in_array($ext, ['jpg','jpeg','png','gif','bmp','webp','tif','tiff'])) {
        $im = new Imagick($dest);
        $im->setImageFormat('png');
        $im->thumbnailImage(180, 0);
        $im->writeImage($thumb_path);
        $im->clear(); $im->destroy();
    } elseif ($ext === 'pdf') {
        $im = new Imagick();
        $im->setResolution(140, 140);
        $im->readImage($dest.'[0]');
        $im->setImageFormat('png');
        $im->setImageBackgroundColor('white');
        if ($im->getImageAlphaChannel()) {
            $im = $im->mergeImageLayers(Imagick::LAYERMETHOD_FLATTEN);
        }
        $im->thumbnailImage(340, 0);
        $im->writeImage($thumb_path);
        $im->clear(); $im->destroy();
    }
} catch (Exception $e) {}

// 6. Inserisci asset in dam_assets
$owner_id = $_SESSION['user_id'] ?? 1;
$shared = 0;
$upload_date = date('Y-m-d H:i:s');
$description = '';
$tags = '';
$stmt = $conn->prepare("INSERT INTO dam_assets (elemento_id, filename, original_filename, description, tags, upload_date, owner_id, tipo, shared, cliente_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
$stmt->bind_param("issssssiii", $elemento_id_dam, $filename, $original_filename, $description, $tags, $upload_date, $owner_id, $tipo, $shared, $cliente_id);
if (!$stmt->execute()) {
    $stmt->close(); $conn->close();
    error_page('ERRORE: Errore inserimento DAM asset', 'Errore');
    exit;
}
$stmt->close();

// 7. Segna asset come archiviato
$stmt = $conn->prepare("UPDATE progetti_assets SET archiviato = 1 WHERE id = ?");
$stmt->bind_param("i", $asset_id);
$stmt->execute();
$stmt->close();
$conn->close();

// 8. Redirect
// Imposta flash specifico per la pagina "dam_progapprovati" e redirect
$_SESSION['dam_progapprovati_success'] = 'Archiviazione completata';
// If the request expects JSON (AJAX), return a JSON payload with redirect URL
if (!empty($is_json)) {
    header('Content-Type: application/json');
    echo json_encode(['status' => 'ok', 'redirect' => BASE_PATH . '/dam/dam_progapprovati']);
    exit;
}

header('Location: ' . BASE_PATH . '/dam/dam_progapprovati');
exit;
