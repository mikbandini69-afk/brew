<link rel="stylesheet" href="<?= BASE_PATH ?>/static/css/stili_progetti.css?v=<?= (@filemtime(__DIR__ . '/../static/css/stili_progetti.css') ?: '1') ?>">
<link rel="stylesheet" href="<?= BASE_PATH ?>/static/css/stili_dam.css?v=<?= (@filemtime(__DIR__ . '/../static/css/stili_dam.css') ?: '1') ?>">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
<script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script>
<link href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css" rel="stylesheet" /> 

<script>window.BASE_PATH = "<?= BASE_PATH ?>";</script>
<script>window.BASE_CSRF_TOKEN = "<?= function_exists('csrf_token') ? csrf_token() : '' ?>";</script>
<!-- Forza ricaricamento script in caso di cache client (temporaneo) -->
<script src="<?= BASE_PATH ?>/static/js/functions.js?v=<?= time() ?>"></script>
