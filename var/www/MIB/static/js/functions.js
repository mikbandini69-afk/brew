function getCsrfToken() {
  // 1) preferisci un token server-injected se lo hai
  if (window.BASE_CSRF_TOKEN) return window.BASE_CSRF_TOKEN;

  // 2) altrimenti prendi il primo input hidden csrf presente in pagina (upload/edit form)
  var el = document.querySelector('input[name="csrf"]');
  return el ? el.value : '';
}

// Debug: indicate current script load (remove after debugging)
try { console.info('functions.js loaded (debug)'); } catch(e){}


function appendCsrfToForm(formEl) {
  if (!formEl || formEl.querySelector('input[name="csrf"]')) return;
  var t = getCsrfToken();
  if (!t) return;
  var inp = document.createElement('input');
  inp.type = 'hidden';
  inp.name = 'csrf';
  inp.value = t;
  formEl.appendChild(inp);
}

function appendCsrfToFormData(fd) {
  var t = getCsrfToken();
  if (!t) return;
  if (!fd.has('csrf')) fd.append('csrf', t);
}


// (opzionale ma robusto: utile se lo script un domani diventa type="module")
window.getCsrfToken = getCsrfToken;
window.appendCsrfToForm = appendCsrfToForm;
window.appendCsrfToFormData = appendCsrfToFormData;

// Funzione per download asset via POST (usata da progetti_viewer.php)
window.confermaDownloadAsset = function(asset_id, action_url) {
  var form = document.createElement('form');
  form.method = 'POST';
  form.action = action_url;
  form.style.display = 'none';

  var idField = document.createElement('input');
  idField.type = 'hidden';
  idField.name = 'asset_id';
  idField.value = asset_id;
  form.appendChild(idField);

  appendCsrfToForm(form); // ✅


document.body.appendChild(form);
form.submit();
setTimeout(function(){ form.remove(); }, 0);
return false;

};
// Gestione visualizzazione e chiusura modale rotateNotice (rotazione schermo)
function showRotateNoticeIfNeeded() {
    var notice = document.getElementById('rotateNotice');
    if (!notice) return;
    var isMobile = window.matchMedia('(max-width:900px)').matches;
    var isPortrait = window.matchMedia('(orientation: portrait)').matches;
    if (isMobile && isPortrait) {
        notice.classList.add('visible');
        notice.style.display = '';
        document.documentElement.style.overflow = 'hidden';
    } else {
        notice.classList.remove('visible');
        notice.style.display = 'none';
        document.documentElement.style.overflow = '';
    }
}
document.addEventListener('DOMContentLoaded', function() {
    showRotateNoticeIfNeeded();
    window.addEventListener('resize', showRotateNoticeIfNeeded);
    window.addEventListener('orientationchange', showRotateNoticeIfNeeded);
    var btn = document.getElementById('rotateClose');
    if (btn) {
        btn.addEventListener('click', function() {
            var notice = document.getElementById('rotateNotice');
            if (notice) notice.style.display = 'none';
            document.documentElement.style.overflow = '';
        });
    }
});


// Invio automatico del form filtri utenti al cambio dei checkbox
        document.addEventListener('DOMContentLoaded', function() {
            var form = document.querySelector('.utenti-filters');
            if (!form) return;
            var checks = form.querySelectorAll('input[type="checkbox"][name="solo_bloccati"], input[type="checkbox"][name="solo_da_attivare"]');
            checks.forEach(function(chk) {
                chk.addEventListener('change', function() {
                    form.submit();
                });
            });
        });



// ---------- Checkbox condivisione ----------

document.addEventListener("DOMContentLoaded", function() {
    document.querySelectorAll('.share-checkbox').forEach(function(box) {
        box.addEventListener('change', function() {
            alert('Per confermare la modifica di condivisione devi cliccare "Salva"!');
        });
    });

    // Drag & Drop upload gestione - supporta più modali sulla stessa pagina
    document.querySelectorAll('.modal-upload-elem').forEach(function(modal) {
        var dropzone = modal.querySelector('.dropzone-elem');
        var fileInput = modal.querySelector('.file-input-elem');
        var selectedFiles = modal.querySelector('.selected-files-elem');
        var chooseLink = dropzone ? dropzone.querySelector('.dropzone-choose-elem') : null;
        if (dropzone && fileInput) {
            dropzone.addEventListener('dragover', function(e) {
                e.preventDefault(); this.style.background = "#ffd5d5";
            });
            dropzone.addEventListener('dragleave', function(e) {
                e.preventDefault(); this.style.background = "#ffecec";
            });
            dropzone.addEventListener('drop', function(e) {
                e.preventDefault();
                this.style.background = "#ffecec";
                fileInput.files = e.dataTransfer.files;
                updateFileList();
            });
            dropzone.addEventListener('click', function() {
                fileInput.click();
            });
            if (chooseLink) {
                chooseLink.addEventListener('click', function(e){
                    e.stopPropagation();
                    fileInput.click();
                });
            }
            fileInput.addEventListener('change', updateFileList);
        }
        function updateFileList() {
            if(fileInput && fileInput.files && fileInput.files.length > 0) {
                var txt = "<b>File selezionati:</b> " +
                    Array.from(fileInput.files).map(f => f.name).join(", ");
                if(selectedFiles) selectedFiles.innerHTML = txt;
            } else {
                if(selectedFiles) selectedFiles.innerHTML = "";
            }
        }
    });
});


// Gestione submit upload asset via AJAX
document.addEventListener('DOMContentLoaded', function() {
    var uploadForm = document.getElementById('uploadElemForm');
    if (uploadForm) {
        uploadForm.addEventListener('submit', function(e) {
            e.preventDefault();
            // Se non ci sono file selezionati non fare nulla
            var fileInput = uploadForm.querySelector('.file-input-elem');
            if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
                return;
            }
            var formData = new FormData(uploadForm);
            // Flag per indicare al server che la richiesta arriva da fetch/AJAX
            formData.append('ajax', '1');
            var msgDiv = document.getElementById('modalUploadMsg');
            msgDiv.innerHTML = '';
            // Progress bar
            var progressWrap = uploadForm.querySelector('.upload-progress-wrap');
            var progressBar = uploadForm.querySelector('.upload-progress-bar');
            var progressText = uploadForm.querySelector('.upload-progress-text');
            if (progressWrap && progressBar && progressText) {
                progressWrap.style.display = 'flex';
                progressBar.style.width = '0%';
                progressText.textContent = '0%';
            }
            // Validazione minima: verifica presenza dei campi richiesti senza esporre i valori
            var hasElemento = !!formData.get('elemento_id');
            if (!hasElemento) {
                msgDiv.innerHTML = '<div style="color:red;margin-top:8px;">Errore: manca elemento_id. Caricamento annullato.</div>';
                if (progressWrap) progressWrap.style.display = 'none';
                return;
            }

            var xhr = new XMLHttpRequest();
            xhr.open('POST', uploadForm.action, true);
            xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
            xhr.upload.onprogress = function(e) {
                if (e.lengthComputable && progressBar && progressText) {
                    var percent = Math.round((e.loaded / e.total) * 100);
                    progressBar.style.width = percent + '%';
                    progressText.textContent = percent + '%';
                }
            };
            xhr.onload = function() {
                if (progressWrap) progressWrap.style.display = 'none';
                var bodyText = xhr.responseText;
                var parsed = null;
                try { parsed = JSON.parse(bodyText); } catch (e) { parsed = null; }
                if (xhr.status >= 200 && xhr.status < 300) {
                    msgDiv.innerHTML = '<span style="color:green;font-size:1.2em;">Caricamento completato!</span>';
                    setTimeout(function(){ window.location.reload(); }, 800);
                } else if (xhr.status === 409) {
                    var msg = (parsed && parsed.messaggio) || (parsed && parsed.messaggi) || bodyText || 'Errore di caricamento';
                    msgDiv.innerHTML = '<span style="color:red;font-weight:bold;font-size:1.1em;">' + msg + '</span>';
                    setTimeout(function(){ window.location.reload(); }, 3500);
                } else {
                    var serverMsg = (parsed && parsed.messaggio) || (parsed && parsed.messaggi) || bodyText || 'Errore generico nel caricamento';
                    msgDiv.innerHTML = '<div style="color:red;font-weight:bold;font-size:1.1em;">HTTP ' + xhr.status + ': ' + serverMsg + '</div>';
                    if (parsed && Array.isArray(parsed.files)) {
                        var list = document.createElement('ul');
                        parsed.files.forEach(function(f) {
                            var text = f.messaggio || f.message || f.name || 'Errore file';
                            var li = document.createElement('li');
                            li.textContent = (f.name ? f.name + ': ' : '') + text;
                            list.appendChild(li);
                        });
                        msgDiv.appendChild(list);
                    }
                    setTimeout(function(){ window.location.reload(); }, 4000);
                }
            };
            xhr.onerror = function() {
                if (progressWrap) progressWrap.style.display = 'none';
                msgDiv.innerHTML = '<span style="color:red;font-weight:bold;font-size:1.1em;">Errore di rete nel caricamento</span>';
                setTimeout(function(){ window.location.reload(); }, 4000);
            };
            xhr.send(formData);
        });
    }
});


// (Rimosse implementazioni duplicate di anteprima immagine — usare la versione IIFE alla fine del file)



document.addEventListener("DOMContentLoaded", function() {
    const popup = document.getElementById('assetPreviewPopup');
    if (!popup) return; // Se non esiste, non fare nulla
    document.querySelectorAll('.asset-thumb').forEach(function(img) {
        img.addEventListener('mouseenter', function(e) {
            // Ricava il nome base della thumb (es: prova.png -> prova)
            const thumbSrc = img.src;
            const matches = thumbSrc.match(/\/thumbnails\/([^\.]+)\.png$/);
            let originalSrc = thumbSrc;
            if (matches && matches[1]) {
                // Ricava il nome originale dal data-original-filename se presente, altrimenti usa la convenzione
                const originalFilename = img.getAttribute('data-original-filename');
                if (originalFilename) {
                    originalSrc = (window.BASE_PATH || '') + '/static/assets/original_img/' + originalFilename;
                } else {
                    // Prova con .jpg
                    originalSrc = (window.BASE_PATH || '') + '/static/assets/original_img/' + matches[1] + '.jpg';
                }
            }
            const tempImg = new Image();
            tempImg.src = originalSrc;
            tempImg.onload = function() {
                const vw = window.innerWidth;
                const vh = window.innerHeight;
                let w = tempImg.naturalWidth;
                let h = tempImg.naturalHeight;
                let style = '';
                if (w > h) {
                    if (w > vw * 0.98) {
                        style = `width:${vw * 0.98}px; height:auto;`;
                    } else {
                        style = 'width:auto; height:auto;';
                    }
                } else {
                    if (h > vh * 0.98) {
                        style = `height:${vh * 0.98}px; width:auto;`;
                    } else {
                        style = 'width:auto; height:auto;';
                    }
                }
                popup.innerHTML = `<img src="${originalSrc}" alt="Preview" style="${style}">`;
                popup.style.display = 'block';
                popup.style.position = 'fixed';
                popup.style.top = '50%';
                popup.style.left = '50%';
                popup.style.transform = 'translate(-50%, -50%)';
                popup.style.zIndex = 9999;
            };
        });
        img.addEventListener('mouseleave', function() {
            popup.style.display = 'none';
            popup.innerHTML = '';
        });
    });
});


// Init filtro_cat listener (move inline script from manage_roles.php)
function initFilterCategory() {
    var sel = document.getElementById('filtro_cat');
    if (!sel) return;
    sel.addEventListener('change', function() {
        var sub = document.getElementById('filtro_sub');
        if (sub) sub.selectedIndex = 0;
        var form = document.getElementById('filterForm');
        if (form) form.submit();
    });
}

document.addEventListener('DOMContentLoaded', function() { initFilterCategory(); });


// ----------- Select2 Multi-Select: Modularizzato e riutilizzabile -----------

// Inizializza Select2 su tutti i select con classe specificata (es: .select2clienti, .select2utenti)
function initSelect2Multi(className, placeholder, width) {
    function tryInit(attemptsLeft) {
        if (window.jQuery && window.jQuery.fn && window.jQuery.fn.select2) {
            try {
                jQuery(function() {
                    var $els = jQuery('select.' + className);
                    $els.select2({
                        allowClear: false,
                        width: width || '100%'
                    });
                });
                return true;
            } catch (err) {
                console.error('initSelect2Multi: Select2 init error', err);
            }
        }
        if (attemptsLeft > 0) {
            setTimeout(function(){ tryInit(attemptsLeft - 1); }, 200);
        } else {
        }
        return false;
    }
    tryInit(10);
}

// Sincronizza i valori selezionati di Select2 nel form target (supporta submit JS e button[form])
function syncSelect2ToForm($select, cloneClass) {
    var formId = $select.attr('form');
    var $form = null;
    if (formId) {
        $form = jQuery('#' + formId);
        if (!$form.length) $form = null;
    }
    // se non è specificato tramite attributo `form`, cerca il form più vicino
    if (!$form) {
        $form = $select.closest('form');
    }
    if (!$form || !$form.length) return;
    var name = $select.attr('name');
    if (!name) return;
    // rimuovi vecchi clone per questo campo
    $form.find('input.' + cloneClass + '[name="' + name + '"]').remove();
    var vals = $select.val() || [];
    if (!Array.isArray(vals)) vals = [vals];
    vals.forEach(function(v) {
        jQuery('<input>', { type: 'hidden', name: name, value: v, class: cloneClass }).appendTo($form);
    });
}

// Inizializza la logica Select2 per una determinata classe (clienti, utenti, ecc.)
function setupSelect2Logic(className, cloneClass, placeholder, width) {
    initSelect2Multi(className, placeholder, width);
    if (window.jQuery) {
        // Aggiorna i valori selezionati nel form al change
        jQuery(document).on('change', 'select.' + className, function() {
            syncSelect2ToForm(jQuery(this), cloneClass);
        });
        // Sync iniziale per select già presenti
        jQuery(function() {
            jQuery('select.' + className).each(function() { syncSelect2ToForm(jQuery(this), cloneClass); });
        });
        // Workaround: button[form] e submit JS
        jQuery(document).on('pointerdown mousedown', 'button[name="action"]', function(e) {
            var btn = this;
            var formId = btn.getAttribute('form');
            if (!formId) return;
            var $form = jQuery('#' + formId);
            if (!$form.length) return;
            $form.find('input.' + cloneClass).remove();
            jQuery('select.' + className + '[form="' + formId + '"]').each(function() {
                var name = jQuery(this).attr('name');
                if (!name) return;
                var vals = jQuery(this).val() || [];
                if (!Array.isArray(vals)) vals = [vals];
                vals.forEach(function(v) {
                    jQuery('<input>', { type: 'hidden', name: name, value: v, class: cloneClass }).appendTo($form);
                });
            });
        });
        // Anche per button che stanno dentro il form (senza attributo form)
        jQuery(document).on('pointerdown mousedown', 'button[name="action"]', function(e) {
            var btn = this;
            try {
                var $form = jQuery(btn).closest('form');
                if (!$form || !$form.length) return;
                $form.find('input.' + cloneClass).remove();
                $form.find('select.' + className).each(function() {
                    var name = jQuery(this).attr('name');
                    if (!name) return;
                    var vals = jQuery(this).val() || [];
                    if (!Array.isArray(vals)) vals = [vals];
                    vals.forEach(function(v) {
                        jQuery('<input>', { type: 'hidden', name: name, value: v, class: cloneClass }).appendTo($form);
                    });
                });
            } catch (err) {
                // non blocchiamo il flusso in produzione
            }
        });
        jQuery(document).on('submit', 'form', function(e) {
            var $form = jQuery(this);
            $form.find('input.' + cloneClass).remove();
            var formId = $form.attr('id');
            // gestione select che usano l'attributo form (button[form] case)
            jQuery('select.' + className + '[form="' + formId + '"]').each(function() {
                var name = jQuery(this).attr('name');
                if (!name) return;
                var vals = jQuery(this).val() || [];
                if (!Array.isArray(vals)) vals = [vals];
                vals.forEach(function(v) {
                    jQuery('<input>', { type: 'hidden', name: name, value: v, class: cloneClass }).appendTo($form);
                });
            });
            // gestione select che sono discendenti diretti del form (display:contents / select inside form)
            $form.find('select.' + className).each(function() {
                var name = jQuery(this).attr('name');
                if (!name) return;
                var vals = jQuery(this).val() || [];
                if (!Array.isArray(vals)) vals = [vals];
                vals.forEach(function(v) {
                    jQuery('<input>', { type: 'hidden', name: name, value: v, class: cloneClass }).appendTo($form);
                });
            });
        });
    }
}

// Inizializzazione automatica per le pagine note (clienti, utenti, progetti)
document.addEventListener('DOMContentLoaded', function() {
    // Per la pagina utenti (clienti associati)
    setupSelect2Logic('select2clienti', '_select2_clienti_clone', undefined, '160px');
    // Per la pagina progetti (utenti associati)
    setupSelect2Logic('select2utenti', '_select2_utenti_clone', undefined, '100%');
});



// Nasconde automaticamente il messaggio clienti dopo 10 secondi
document.addEventListener('DOMContentLoaded', function() {
    var msg = document.querySelector('.clienti-msg');
    if (msg) {
        // Se il messaggio contiene un anchor o un button, non nascondere
        if (!msg.querySelector('a, button')) {
            setTimeout(function() {
                msg.style.display = 'none';
            }, 5000);
        }
    }
});

// (Rimosse implementazioni duplicate di upload modale — usare la versione IIFE DAM più in basso)


window.showDamPreview = function (url, isPdf, isVideo) {
    var body = document.getElementById('damPreviewBody');
    var overlay = document.getElementById('damPreviewOverlay');
    if (!body || !overlay) return;

    body.innerHTML = '';

    var wrapper = document.createElement('div');
    wrapper.className = 'img-modal-media-wrapper';

    // --- FIX PRINCIPALE: autodetect PDF robusto (gestisce .pdf?x= e .pdf#y=)
    // Non usare endsWith: può fallire con querystring/anchor e su browser legacy.
    try {
        if (!isPdf && url && /\.pdf(\?|#|$)/i.test(url)) {
            isPdf = true;
        }
    } catch (e) {}

    if (isPdf) {
        var iframe = document.createElement('iframe');

        // Se l'URL ha già un "#", non aggiungere #view=Fit (evita doppio #)
        var hasHash = (url && url.indexOf('#') !== -1);
        iframe.src = url + (hasHash ? '' : '#view=Fit');

        iframe.className = 'img-modal-iframe';
        iframe.title = 'Anteprima PDF';
        wrapper.appendChild(iframe);

        iframe.addEventListener('load', function () {
            try { adjustMediaSize(iframe, false); } catch (e) {}
        });

    } else if (isVideo) {
        var vid = document.createElement('video');
        vid.src = url;
        vid.controls = true;
        vid.autoplay = true;
        vid.className = 'img-modal-media';
        wrapper.appendChild(vid);

        vid.addEventListener('loadedmetadata', function () {
            try { adjustMediaSize(vid, true); } catch (e) {}
        });

    } else {
        var img = document.createElement('img');
        img.src = url;
        img.alt = 'Anteprima asset';
        img.className = 'img-modal-media';
        wrapper.appendChild(img);

        img.addEventListener('load', function () {
            try { adjustMediaSize(img, false); } catch (e) {}
        });
    }

    body.appendChild(wrapper);

    // Attiva overlay UNA volta
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Crea/mostra bottone close UNA volta
    var extClose = document.getElementById('damPreviewClose');
    if (!extClose) {
        extClose = document.createElement('button');
        extClose.id = 'damPreviewClose';
        extClose.className = 'img-modal-close';
        extClose.setAttribute('aria-label', 'Chiudi anteprima');
        extClose.innerHTML = '&times;';
        extClose.onclick = closeDamPreview;
        document.body.appendChild(extClose);
    }
    extClose.style.display = 'block';
    try { extClose.focus(); } catch (e) {}
};

// Resize helper: if media natural size fits in modal content, display at natural size,
// otherwise fit inside while preserving aspect ratio (justified/contained).
function adjustMediaSize(el, isVideo){
    // Forza spazio fisso sopra/sotto e laterale, media sempre centrato e giustificato sul lato maggiore
    try {
        var padV = 60;
        var padH = 40;
        var vw = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
        var vh = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
        if (el.tagName === 'IFRAME') {
            el.style.width = '100%';
            el.style.height = '100%';
            el.style.maxWidth = '';
            el.style.maxHeight = '';
            el.style.objectFit = '';
        } else {
            el.style.maxWidth = (vw - padH * 2) + 'px';
            el.style.maxHeight = (vh - padV * 2) + 'px';
            el.style.width = '';
            el.style.height = '';
            el.style.objectFit = 'contain';
        }
        el.style.display = 'block';
        el.style.margin = '0 auto';
    } catch(e) { try { console.error('adjustMediaSize error', e); } catch(err){} }
}
window.closeDamPreview = function() {
    var overlay = document.getElementById('damPreviewOverlay');
    var body = document.getElementById('damPreviewBody');
    overlay.classList.remove('active');
    body.innerHTML = '';
    document.body.style.overflow = '';
    var extClose = document.getElementById('damPreviewClose');
    if (extClose) extClose.style.display = 'none';
}
document.addEventListener('keydown', function(e) { if (e.key === 'Escape') { try { window.closeDamPreview(); } catch(err){} } });
 


// DAM

(function(){
  'use strict';

  // Utility per ottenere BASE_PATH impostato dal server (opzionale)
  var BASE = window.BASE_PATH || '';

  // Crea il modal di conferma se non esiste
  function ensureConfirmModal(){
    if (document.getElementById('confirmModal')) return document.getElementById('confirmModal');
    var modal = document.createElement('div');
    modal.id = 'confirmModal';
    modal.className = 'modal-confirm';
    modal.style.display = 'none';
    modal.style.position = 'fixed';
    modal.style.left = 0; modal.style.top = 0; modal.style.right = 0; modal.style.bottom = 0;
    modal.style.background = 'rgba(0,0,0,0.45)';
    modal.style.alignItems = 'center'; modal.style.justifyContent = 'center'; modal.style.zIndex = 9999;

        modal.innerHTML = "<div style=\"background:#fff;padding:18px;max-width:520px;margin:0 12px;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,0.2);\">"
            + "<div id=\"confirmModalMsg\" style=\"margin-bottom:16px;color:#222;line-height:1.4;\"></div>"
            + "<div style=\"text-align:center;display:flex;gap:8px;justify-content:center;\">"
            + "<button id=\"confirmCancelBtn\" class=\"btn\" style=\"background:#b00;color:#fff;border:none;\">Annulla</button>"
            + "<button id=\"confirmOkBtn\" class=\"btn\" style=\"background:#188e18;color:#fff;border:none;\">Conferma</button>"
            + "</div></div>";

    document.body.appendChild(modal);
    return modal;
  }

  // showConfirm(message, callback)
  var currentCb = null;
  function showConfirm(message, cb){
    var modal = ensureConfirmModal();
    var msgEl = modal.querySelector('#confirmModalMsg');
    var okBtn = modal.querySelector('#confirmOkBtn');
    var cancelBtn = modal.querySelector('#confirmCancelBtn');
    msgEl.textContent = message || '';
    currentCb = typeof cb === 'function' ? cb : null;
    modal.style.display = 'flex';

    function cleanup(){
      modal.style.display = 'none';
      currentCb = null;
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
    }
    function onOk(){ try{ if (currentCb) currentCb(); } finally { cleanup(); } }
    function onCancel(){ cleanup(); }
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
  }

    // handleRowActionConfirm: compatibilità per i pulsanti che usano
    // onclick="return handleRowActionConfirm(event, this, {...})"
    function handleRowActionConfirm(ev, btn, opts) {
        try { if (ev && typeof ev.preventDefault === 'function') ev.preventDefault(); } catch(e){}
        opts = opts || {};
        var title = opts.title || opts.message || 'Conferma';
        var message = opts.message || title;
        var okText = opts.okText || 'Conferma';
        var cancelText = opts.cancelText || 'Annulla';

        var modal = ensureConfirmModal();
        var msgEl = modal.querySelector('#confirmModalMsg');
        var okBtn = modal.querySelector('#confirmOkBtn');
        var cancelBtn = modal.querySelector('#confirmCancelBtn');

        msgEl.textContent = message;
        okBtn.textContent = okText;
        cancelBtn.textContent = cancelText;

        function cleanup(){
            try { modal.style.display = 'none'; } catch(e){}
            okBtn.removeEventListener('click', onOk);
            cancelBtn.removeEventListener('click', onCancel);
        }

        function onOk(){
            try {
                // submit the closest form (or form associated via button.form)
                var parentForm = (btn && btn.form) || (btn && btn.closest && btn.closest('form'));
                if (parentForm) {
                    if (btn && btn.name) {
                        var hiddenBtn = document.createElement('input');
                        hiddenBtn.type = 'hidden'; hiddenBtn.name = btn.name; hiddenBtn.value = btn.value || '';
                        parentForm.appendChild(hiddenBtn);
                    }
                    try { appendCsrfToForm(parentForm); } catch(e){}
                    parentForm.submit();
                    return;
                }
                // fallback: if actionUrl provided on dataset
                if (btn && btn.dataset && btn.dataset.actionUrl) {
                    window.location.href = btn.dataset.actionUrl;
                    return;
                }
            } catch(e){}
            finally { cleanup(); }
        }

        function onCancel(){ cleanup(); }

        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        modal.style.display = 'flex';
        try { okBtn.focus(); } catch(e){}
        return false;
    }

  function submitDeleteAsset(assetId, elementoId, clienteId){
  var f = document.createElement('form');
  f.method = 'POST';
  f.action = (BASE || '') + '/dam/dam_elimina_asset';

  var i = document.createElement('input'); i.type='hidden'; i.name='asset_id'; i.value=assetId; f.appendChild(i);
  var e = document.createElement('input'); e.type='hidden'; e.name='elemento_id'; e.value=elementoId; f.appendChild(e);
  var c = document.createElement('input'); c.type='hidden'; c.name='cliente_id'; c.value=clienteId; f.appendChild(c);

  appendCsrfToForm(f); // ✅ (usa helper)

  document.body.appendChild(f);
  f.submit();
}

  // showUploadModalElem(elementoId, clienteId, nome)
  // Se nella pagina esiste un modal con id `modalUploadElem` e un input #modalElementoId, lo apre.
  function showUploadModalElem(elementoId, clienteId, nome){
    var modal = document.getElementById('modalUploadElem');
    if (!modal) return false;
    var elInput = modal.querySelector('#modalElementoId');
    if (elInput) elInput.value = elementoId || '';
    // opzionalmente mostra il nome
    var title = modal.querySelector('#modalUploadTitle');
    if (title && nome) title.textContent = 'Carica asset su ' + nome;
    modal.style.display = 'block';
    return true;
  }

  function hideUploadModalElem(){
    var modal = document.getElementById('modalUploadElem');
    if (!modal) return;
    // Reset file input e lista file selezionati
    var fileInput = modal.querySelector('.file-input-elem');
    if (fileInput) {
        fileInput.value = '';
    }
    var selectedFiles = modal.querySelector('.selected-files-elem');
    if (selectedFiles) {
        selectedFiles.innerHTML = '';
    }
    var msgDiv = modal.querySelector('#modalUploadMsg');
    if (msgDiv) {
        msgDiv.innerHTML = '';
    }
    modal.style.display = 'none';
  }

    // Delegazione eventi: gestisce [data-confirm] e [data-upload-elemento]
    document.addEventListener('click', function(e){
        var btn = e.target.closest('[data-confirm],[data-upload-elemento]');
        if (!btn) return;
        // Se l'elemento più vicino è un form, lasciamo che il listener di submit (eventuale) gestisca la conferma
        if (btn.tagName && btn.tagName.toUpperCase() === 'FORM') return;
        e.preventDefault();

    // upload
    if (btn.dataset.uploadElemento){
      var elemento = parseInt(btn.dataset.uploadElemento || 0, 10);
      var cliente = parseInt(btn.dataset.uploadCliente || 0, 10);
      var nome = btn.dataset.uploadNome || '';
      if (typeof showUploadModalElem === 'function') return showUploadModalElem(elemento, cliente, nome);
      return;
    }

    // conferma
    var msg = btn.dataset.confirm;
    if (msg){
      var actionUrl = btn.dataset.actionUrl;
      var assetId = btn.dataset.assetId;
      var elementoId = btn.dataset.elementoId;
      var clienteId = btn.dataset.clienteId;
            var cb = function(){
                // console.log rimosso
                // If the clicked element is inside a form (e.g., a submit button), submit that form
                var parentForm = (btn && btn.form) || btn.closest('form');
                if (parentForm) {
                    // If the clicked element is a submit button with a name, ensure its name/value are included
                    if (btn.tagName && btn.tagName.toUpperCase() === 'BUTTON' && btn.name) {
                        var hiddenBtn = document.createElement('input');
                        hiddenBtn.type = 'hidden';
                        hiddenBtn.name = btn.name;
                        hiddenBtn.value = btn.value;
                        parentForm.appendChild(hiddenBtn);
                    }
                    
appendCsrfToForm(parentForm);

// requestSubmit triggera l'evento submit (quindi girano gli handler select2)
// e mantiene il "submitter" corretto quando possibile
if (parentForm.requestSubmit) {
  parentForm.requestSubmit(btn);
} else {
  parentForm.submit(); // fallback vecchi browser
}
return;

                }

                if (actionUrl){ window.location.href = actionUrl; return; }
                if (typeof submitDeleteAsset === 'function' && assetId){ submitDeleteAsset(assetId, elementoId, clienteId); return; }
                if (assetId){
                    var f = document.createElement('form');
                    f.method = 'POST';
                    f.action = (BASE||'') + '/dam/dam_elimina_asset';

                    var i  = document.createElement('input'); i.type='hidden';  i.name='asset_id';   i.value=assetId;    f.appendChild(i);
                    var ei = document.createElement('input'); ei.type='hidden'; ei.name='elemento_id'; ei.value=elementoId; f.appendChild(ei);
                    var c  = document.createElement('input'); c.type='hidden';  c.name='cliente_id'; c.value=clienteId;  f.appendChild(c);

                    appendCsrfToForm(f); // ✅ QUI

                    document.body.appendChild(f);
                    f.submit();
                    f.remove(); // opzionale pulizia
                }
            };
      if (typeof showConfirm === 'function'){
        showConfirm(msg, cb);
      } else {
        if (confirm(msg)) cb();
      }
    }
  }, false);

    // Intercetta submit dei form che usano data-confirm e mostra la modal centrale
    document.addEventListener('submit', function(e){
        var form = e.target;
        if (!form || form.tagName.toUpperCase() !== 'FORM') return;
        var msg = form.getAttribute('data-confirm');
        if (!msg) return; // nessuna conferma richiesta
        e.preventDefault();
        var cb = function(){
            // rimuoviamo temporaneamente l'attributo per evitare loop e inviamo
            form.removeAttribute('data-confirm');
            // append csrf se necessario (per submit creati dinamicamente non serve)
            form.submit();
        };
        if (typeof showConfirm === 'function'){
            showConfirm(msg, cb);
        } else {
            if (confirm(msg)) cb();
        }
    }, false);

  // Espongo le funzioni utili globalmente
  window.showConfirm = showConfirm;
  window.submitDeleteAsset = submitDeleteAsset;
  window.showUploadModalElem = showUploadModalElem;
  window.hideUploadModalElem = hideUploadModalElem;

})();

// Funzioni DAM extra: archivio e anteprima immagine
(function(){
  'use strict';

  function showImgModal(src){
    var overlay = document.getElementById('imgModalOverlay');
    if(!overlay){
      // create simple overlay
      overlay = document.createElement('div'); overlay.id='imgModalOverlay'; overlay.className='img-modal-overlay'; overlay.setAttribute('role','dialog'); overlay.setAttribute('aria-modal','true');
      var inner = document.createElement('div'); inner.className='img-modal-content';
      var btn = document.createElement('button'); btn.type='button'; btn.className='img-modal-close'; btn.setAttribute('aria-label','Chiudi anteprima'); btn.textContent='×'; btn.style.background='none'; btn.style.border='none'; btn.style.fontSize='2em'; btn.style.color='#fff'; btn.style.cursor='pointer';
    var img = document.createElement('img'); img.id='img-modal-img'; img.alt='Anteprima'; img.style.maxWidth='100%'; img.style.maxHeight='100%'; img.style.display='block';
            inner.appendChild(btn); inner.appendChild(img); overlay.appendChild(inner); document.body.appendChild(overlay);
            var closeFn = function(){ overlay.classList.remove('active'); document.body.style.overflow = ''; };
            btn.addEventListener('click', function(){ closeFn(); });
            overlay.addEventListener('click', function(){ closeFn(); });
            inner.addEventListener('click', function(e){ e.stopPropagation(); });
    }
    var img = overlay.querySelector('#img-modal-img'); if(img){ img.src = src; }
        // Activate with CSS-controlled layout to avoid inline display reflows
        overlay.classList.add('active');
        try{ document.body.style.overflow = 'hidden'; }catch(e){}
  }

  function showArchiveModal(filename, assetId){
    var modal = document.getElementById('archiveConflictModal');
    if(!modal) return;
    var title = modal.querySelector('#archiveConflictTitle');
    var msg = modal.querySelector('#archiveConflictMsg');
    if(msg) msg.textContent = 'Il file "' + filename + '" esiste già in questo elemento DAM.';
    modal.style.display = 'block';
    var onClose = function(){ modal.style.display = 'none'; };
    var btnCancel = modal.querySelector('#archiveCancelBtn'); if(btnCancel) btnCancel.onclick = onClose;
    var btnVersion = modal.querySelector('#archiveVersionBtn'); if(btnVersion) btnVersion.onclick = function(){ postArchiveAction(assetId, 'versioning'); };
    var btnOverwrite = modal.querySelector('#archiveOverwriteBtn'); if(btnOverwrite) btnOverwrite.onclick = function(){ postArchiveAction(assetId, 'overwrite'); };
  }

  function archiveAsset(assetId, clienteId, progettoId, elementoId){
    
    var doArchive = function(){
      fetch((window.BASE_PATH||'') + '/dam/archivia/' + assetId, { headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } })
        .then(function(r){ return r.json(); })
            .then(function(data){
                if (data && data.status === 'conflict') {
                    // Se c'è conflitto, mostra la modale e metti il focus sul pulsante
                    // "Crea nuova versione" per permettere all'utente di confermare.
                    showArchiveModal(data.filename, assetId);
                    try {
                        var modal = document.getElementById('archiveConflictModal');
                        if (modal) {
                            var btnVersion = modal.querySelector('#archiveVersionBtn');
                            if (btnVersion) {
                                btnVersion.focus();
                            }
                        }
                    } catch(e){}
                } else if (data && data.redirect) {
                    window.location = data.redirect;
                } else {
                    window.location.reload();
                }
            })
        .catch(function(){ window.location.reload(); });
    };
    var msg = 'Archiviare questo asset?';
    if (typeof showConfirm === 'function') { showConfirm(msg, doArchive); } else { if (!confirm(msg)) return; doArchive(); }
  }

 function postArchiveAction(assetId, action){
  var form = new FormData();
  form.append('asset_id', assetId);
  if (action === 'versioning') form.append('versioning', '1');
  if (action === 'overwrite') form.append('overwrite', '1');

    appendCsrfToFormData(form); // ✅

  fetch((window.BASE_PATH||'') + '/dam/archivia/' + assetId, {
    method: 'POST',
    body: form,
        headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-TOKEN': getCsrfToken() },
        credentials: 'same-origin'
  })
    .then(function(r){ if (r.redirected) { window.location = r.url; return; } return r.text(); })
        .then(function(text){ window.location.reload(); })
  .catch(function(){ window.location.reload(); });
}

  // esposizione globale
  window.showImgModal = showImgModal;
  window.showArchiveModal = showArchiveModal;
  window.archiveAsset = archiveAsset;
  window.postArchiveAction = postArchiveAction;
    // DAM multi-download helpers
    window.toggleSelectAll = function(master){
        var checkboxes = document.querySelectorAll('.asset-select-checkbox');
        checkboxes.forEach(function(cb){ cb.checked = !!master.checked; });
        onAssetCheckboxChange();
    };
    window.onAssetCheckboxChange = function(){
        var any = false; var checkboxes = document.querySelectorAll('.asset-select-checkbox');
        checkboxes.forEach(function(cb){ if(cb.checked) any = true; });
        var btn = document.getElementById('downloadSelectedBtn'); if(btn) btn.disabled = !any;
    };
   window.downloadSelectedAssets = function(collezioneId){
  var checkboxes = document.querySelectorAll('.asset-select-checkbox:checked');
  if(!checkboxes || checkboxes.length === 0) return alert('Seleziona almeno un asset da scaricare.');

  var form = document.createElement('form');
  form.method = 'POST';
  form.action = (window.BASE_PATH||'') + '/inc/dam/dam_download_multiple.php';

  checkboxes.forEach(function(cb){
    var inp = document.createElement('input');
    inp.type='hidden';
    inp.name='asset_ids[]';
    inp.value = cb.value;
    form.appendChild(inp);
  });

  var elemInp = document.createElement('input');
  elemInp.type='hidden';
  elemInp.name='elemento_id';
  elemInp.value = collezioneId;
  form.appendChild(elemInp);

  appendCsrfToForm(form); // ✅

  document.body.appendChild(form);
  form.submit();
  form.remove();
};

    // Edit asset modal handlers
    window.showEditAssetModal = function(assetId, description, tags, elementoId, clienteId, originalFilename){
        var modal = document.getElementById('editAssetModal');
        if(!modal) return alert('Modal di modifica non disponibile');
        modal.querySelector('#editAssetId').value = assetId;
        modal.querySelector('#editElementoId').value = elementoId;
        modal.querySelector('#editClienteId').value = clienteId;
        modal.querySelector('#editAssetFilename').textContent = originalFilename || '';
        modal.querySelector('#editAssetDescription').value = description || '';
        modal.querySelector('#editAssetTags').value = tags || '';
        modal.style.display = 'flex';
    };

    window.hideEditAssetModal = function(){
        var modal = document.getElementById('editAssetModal'); if(modal) modal.style.display='none';
    };

    window.submitEditAsset = function(ev){
        ev && ev.preventDefault();
        var modal = document.getElementById('editAssetModal');
        if(!modal) return;
        var assetId = modal.querySelector('#editAssetId').value;
        var elementoId = modal.querySelector('#editElementoId').value;
        var clienteId = modal.querySelector('#editClienteId').value;
        var description = modal.querySelector('#editAssetDescription').value;
        var tags = modal.querySelector('#editAssetTags').value;
        var updateDate = modal.querySelector('#editUpdateDate').checked ? 1 : 0;
        var form = new FormData();
        form.append('asset_id', assetId);
        form.append('elemento_id', elementoId);
        form.append('cliente_id', clienteId);
        form.append('description', description);
        form.append('tags', tags);
        form.append('update_date', updateDate);
        appendCsrfToFormData(form);
        fetch((window.BASE_PATH||'') + '/inc/dam/dam_edit_asset.php', { method: 'POST', body: form, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
            .then(function(r){ return r.json ? r.json() : r.text(); })
            .then(function(data){
                if (data && data.status === 'ok') {
                    hideEditAssetModal();
                    window.location.reload();
                } else {
                    alert((data && data.message) ? data.message : 'Errore durante salvataggio');
                }
            })
            .catch(function(){ alert('Errore di rete'); });
    };

    // Delegated click handler for edit buttons (uses data-* attributes)
    document.addEventListener('click', function(e){
        var btn = e.target.closest('.btn-edit-asset');
        if (!btn) return;
        var assetId = btn.getAttribute('data-asset-id');
        var description = btn.getAttribute('data-description') || '';
        var tags = btn.getAttribute('data-tags') || '';
        var elementoId = btn.getAttribute('data-elemento-id');
        var clienteId = btn.getAttribute('data-cliente-id');
        var filename = btn.getAttribute('data-filename') || '';
        showEditAssetModal(parseInt(assetId,10)||0, description, tags, parseInt(elementoId,10)||0, parseInt(clienteId,10)||0, filename);
    });
})();

// Mostra/nascondi password: riutilizza la stessa logica usata nelle pagine di login/register
document.addEventListener('DOMContentLoaded', function(){
    document.querySelectorAll('.pw-toggle-btn').forEach(function(btn){
        btn.addEventListener('click', function(){
            var inp = btn.parentElement.querySelector('.pw-input');
            if(!inp) return;
            if(inp.type === 'password'){
                inp.type = 'text';
                btn.innerHTML = '<i class="fa fa-eye-slash"></i>';
                btn.setAttribute('aria-label','Nascondi password');
            } else {
                inp.type = 'password';
                btn.innerHTML = '<i class="fa fa-eye"></i>';
                btn.setAttribute('aria-label','Mostra password');
            }
        });
    });
});

// Validazione password lato client per campi .pw-input presenti nel form
// Regole: minimo 8 caratteri, almeno una maiuscola, una minuscola, una cifra e un carattere speciale
document.addEventListener('submit', function (e) {
  try {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;

    var pw = form.querySelector('.pw-input');
    if (!pw) return; // nessun campo password da validare

    var val = (pw.value || '').trim();
    if (!val) return; // password vuota = nessuna modifica richiesta

    // rimuovi eventuale errore precedente
    var container = pw.parentElement;
    var existingErr = container && container.parentElement
      ? container.parentElement.querySelector('.pw-err')
      : null;
    if (existingErr) existingErr.remove();

    var strongRe = /(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}/;
    if (!strongRe.test(val)) {
      e.preventDefault(); // BLOCCA solo questo submit

      var msg = 'Password non valida: almeno 8 caratteri, una maiuscola, una minuscola, un numero e un carattere speciale';

      var err = document.createElement('div');
      err.className = 'pw-err';
      err.style.color = 'red';
      err.style.fontSize = '0.95em';
      err.style.marginTop = '6px';
      err.textContent = msg;

      // Inserisce l'errore subito dopo il contenitore dell'input
      if (container && container.parentNode) {
        container.parentNode.insertBefore(err, container.nextSibling);
      } else {
        pw.parentElement.appendChild(err);
      }

      try { pw.focus(); } catch (_) {}
      return;
    }
  } catch (err) {
    console.error('pw validation error', err);
  }
}, false); // <-- IMPORTANTISSIMO: bubble, non capture
/* ---------------------------------------------------------
   manage_users.php: funzioni chiamate dagli onclick
   - handleSaveUserConfirm(event, this)
   - handleRowActionConfirm(event, this, opts)
--------------------------------------------------------- */
(function () {
  'use strict';

  function submitFormPreservingButton(btn) {
    if (!btn) return false;

    var form = btn.form;
    if (!form && btn.closest) form = btn.closest('form');
    if (!form) return false;

    // clona name/value del bottone in un hidden (per compatibilità con form.submit)
    if (btn.name) {
      var old = form.querySelector
        ? form.querySelector('input._submit_clone[name="' + btn.name + '"]')
        : null;
      if (old && old.parentNode) old.parentNode.removeChild(old);

      var hiddenBtn = document.createElement('input');
      hiddenBtn.type = 'hidden';
      hiddenBtn.name = btn.name;
      hiddenBtn.value = btn.value || '';
      hiddenBtn.className = '_submit_clone';
      form.appendChild(hiddenBtn);
    }

    // CSRF: aggiunge solo se manca
    try {
      if (window.appendCsrfToForm) window.appendCsrfToForm(form);
    } catch (e) {}

    // requestSubmit se disponibile (mantiene submitter e triggera handler submit)
    if (form.requestSubmit) {
      try {
        form.requestSubmit(btn);
      } catch (e2) {
        form.submit();
      }
    } else {
      form.submit();
    }
    return false;
  }

  window.handleSaveUserConfirm = function (ev, btn) {
    try { if (ev && ev.preventDefault) ev.preventDefault(); } catch (e) {}

    var msg = 'Salvare le modifiche?';

    if (typeof window.showConfirm === 'function') {
      window.showConfirm(msg, function () { submitFormPreservingButton(btn); });
    } else {
      if (window.confirm(msg)) submitFormPreservingButton(btn);
    }
    return false;
  };

  window.handleRowActionConfirm = function (ev, btn, opts) {
    try { if (ev && ev.preventDefault) ev.preventDefault(); } catch (e) {}

    var msg = (opts && opts.message) ? String(opts.message) : 'Confermi questa azione?';

    if (typeof window.showConfirm === 'function') {
      window.showConfirm(msg, function () { submitFormPreservingButton(btn); });
    } else {
      if (window.confirm(msg)) submitFormPreservingButton(btn);
    }
    return false;
  };
})();