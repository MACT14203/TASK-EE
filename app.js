// CodePen → ahora PWA (GitHub Pages). Exportación a PDF con notas.
// Botón en header: "📄 PDF". Sin importar ni backup JSON.

const $ = (sel, ctx=document) => ctx.querySelector(sel);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

const LS_KEYS = {
  EXTRA_CONTACTS: 'contactsExtra',   // contactos añadidos / editados
  NOTES: 'notesByEmail',             // historial de notas {email:[{text,ts}]}
  DELETED: 'contactsDeleted'         // set de emails eliminados
};

const state = {
  view: 'home', // 'home' | 'list'
  bloque: null, // 'TASK' | 'Educación Especial'
  query: ''
};

// --- util persistencia ---
function getExtras(){ return JSON.parse(localStorage.getItem(LS_KEYS.EXTRA_CONTACTS) || '[]'); }
function setExtras(arr){ localStorage.setItem(LS_KEYS.EXTRA_CONTACTS, JSON.stringify(arr)); }

function getNotes(){ return JSON.parse(localStorage.getItem(LS_KEYS.NOTES) || '{}'); }
function setNotes(map){ localStorage.setItem(LS_KEYS.NOTES, JSON.stringify(map)); }

function getDeletedSet(){
  const arr = JSON.parse(localStorage.getItem(LS_KEYS.DELETED) || '[]');
  return new Set(arr);
}
function setDeletedSet(set){
  localStorage.setItem(LS_KEYS.DELETED, JSON.stringify(Array.from(set)));
}

function cleanBloque(c){
  const b = (c.bloque || '').toLowerCase();
  return {
    ...c,
    bloque: (!b || b.startsWith('task')) ? 'TASK' :
            (b.includes('educ')) ? 'Educación Especial' : c.bloque
  };
}

// Normalizador para búsqueda (sin acentos y en minúsculas)
function norm(s){
  return (s || '')
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g,'')
    .toLowerCase();
}

// Carga final: base + overrides (extras) + filtro de eliminados
function loadContacts(){
  const base = (window.__CONTACTS__ || []).map(cleanBloque);
  const extras = getExtras().map(cleanBloque);
  const deleted = getDeletedSet();

  // Construir mapa por email (override por extras)
  const byEmail = new Map();
  for(const c of base){ if(c.email) byEmail.set(c.email.toLowerCase(), { ...c }); }
  for(const c of extras){ if(c.email) byEmail.set(c.email.toLowerCase(), { ...c }); }

  // Crear lista y filtrar eliminados
  const list = [];
  for(const [email, c] of byEmail.entries()){
    if(deleted.has(email)) continue; // ocultos
    list.push({ ...c });
  }
  return list;
}

let contacts = loadContacts();

// Efecto glow
function onPointerGlow(e){
  const btn = e.currentTarget;
  const rect = btn.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  btn.style.setProperty('--x', x+'px');
  btn.style.setProperty('--y', y+'px');
}

function render(){
  const app = $('#app');
  app.innerHTML = ''; // evita duplicados

  const container = document.createElement('div');
  container.className = 'container';

  const header = document.createElement('div');
  header.className = 'header';
  header.innerHTML = `
    <div class="brand">
      <div class="logo"></div>
      <div>
        <div class="title">Contactos • EE & TASK</div>
        <div class="sub">Directorio interno — Mayagüez Academy</div>
      </div>
    </div>
    <div style="display:flex; gap:8px; align-items:center;">
      <button class="icon-btn" id="pdfBtn" title="Descargar PDF">📄 PDF</button>
    </div>
  `;
  container.appendChild(header);

  if(state.view === 'home'){
    const hero = document.createElement('div');
    hero.className = 'hero';

    const card1 = document.createElement('div');
    card1.className = 'card';
    card1.innerHTML = `
      <h2>Buscar por bloque</h2>
      <p class="sub" style="margin:4px 0 12px;">Elige un bloque para ver el directorio.</p>
      <div style="display:grid; grid-template-columns:1fr; gap:12px;">
        <button class="glow-btn pulse" id="btnTask"><span class="label">👨🏽‍🏭 Bloque TASK</span></button>
        <button class="glow-btn pulse" id="btnEE"><span class="label">🧩 Educación Especial</span></button>
      </div>
    `;
    hero.appendChild(card1);

    const card2 = document.createElement('div');
    card2.className = 'card';
    card2.innerHTML = `
      <h2>Tips</h2>
      <ul style="margin:8px 0 0 18px; color:#cbd5e1; line-height:1.7;">
        <li>Busca por <b>nombre, salón, estudiantes o email</b>.</li>
        <li>Todo se guarda <b>en este dispositivo</b> (contactos, notas, eliminados).</li>
        <li>Usa <b>PDF</b> para descargar un reporte actualizado.</li>
      </ul>
    `;
    hero.appendChild(card2);

    container.appendChild(hero);

    setTimeout(()=>{
      $('#btnTask')?.addEventListener('pointermove', onPointerGlow);
      $('#btnEE')?.addEventListener('pointermove', onPointerGlow);
      $('#btnTask')?.addEventListener('click', ()=>{ state.view='list'; state.bloque='TASK'; render(); });
      $('#btnEE')?.addEventListener('click', ()=>{ state.view='list'; state.bloque='Educación Especial'; render(); });
    },0);

  } else if (state.view === 'list'){
    const tabs = document.createElement('div');
    tabs.className = 'tabs';
    tabs.innerHTML = `
      <div class="tab ${state.bloque==='TASK'?'active':''}" data-b="TASK">TASK</div>
      <div class="tab ${state.bloque==='Educación Especial'?'active':''}" data-b="Educación Especial">Educación Especial</div>
      <div class="tab" id="backHome">← Inicio</div>
    `;
    container.appendChild(tabs);

    tabs.addEventListener('click', (e)=>{
      const el = e.target.closest('.tab');
      if(!el) return;
      if(el.id==='backHome'){ state.view='home'; render(); return; }
      const b = el.getAttribute('data-b');
      if(b){ state.bloque = b; $$('.tab', tabs).forEach(x=>x.classList.remove('active')); el.classList.add('active'); renderList(); }
    });

    // Acciones: buscador + agregar
    const actionsRow = document.createElement('div');
    actionsRow.className = 'actions-row';
    actionsRow.innerHTML = `
      <div class="search">
        🔎 <input id="q" placeholder="Buscar por nombre, salón, estudiantes o email..." value="${state.query}">
        <button class="icon-btn" id="clear">✖</button>
      </div>
      <button class="add-btn" id="addContact">+ Agregar contacto</button>
    `;
    container.appendChild(actionsRow);

    const q = $('#q', actionsRow);
    const clear = $('#clear', actionsRow);
    q.addEventListener('input', (e)=>{ state.query = e.target.value; renderList(); });
    clear.addEventListener('click', ()=>{ state.query=''; q.value=''; renderList(); });
    $('#addContact', actionsRow).addEventListener('click', openAddModal);

    // Lista
    const listWrap = document.createElement('div');
    listWrap.className='card';
    listWrap.innerHTML = `<div class="list" id="list"></div>`;
    container.appendChild(listWrap);
  }

  // Pie con crédito (sincronizado con PDF)
  const footer = document.createElement('div');
  footer.className = 'footer-note';
  footer.id = 'appCredit';
  footer.textContent = 'App desarrollado por Miguel A. Cruz Torres. Para contización en la creación de apps: tcam14203@icloud.com';
  container.appendChild(footer);

  app.appendChild(container);

  // Botón PDF
  $('#pdfBtn')?.addEventListener('click', generatePdf);

  if(state.view === 'list') renderList();

  ensureToast(); // para deshacer
}

function sortByNameEs(a,b){
  const A = (a.nombre||'').toString();
  const B = (b.nombre||'').toString();
  return A.localeCompare(B, 'es', { sensitivity:'base' });
}

function renderList(){
  const list = $('#list');
  if(!list) return;

  contacts = loadContacts(); // refresca datos
  let items = contacts.filter(c => c.bloque === state.bloque);

  // Filtro multi-campo
  const q = norm(state.query || '');
  if(q){
    items = items.filter(c => {
      const haystack = [
        c.nombre, c.salon, c.estudiantes, c.email
      ].map(norm).join(' | ');
      return haystack.includes(q);
    });
  }

  // Orden alfabético por nombre
  items.sort(sortByNameEs);

  list.innerHTML = '';
  items.forEach(c => {
    const item = document.createElement('div');
    item.className = 'item';
    item.innerHTML = `
      <div>
        <div class="name">${c.nombre || '(Sin nombre)'}</div>
        <div class="muted">${c.salon || ''}</div>
      </div>
      <div class="badge">${c.bloque}</div>
    `;
    item.addEventListener('click', ()=> openContactModal(c));
    list.appendChild(item);
  });

  if(!items.length){
    const empty = document.createElement('div');
    empty.className = 'sub';
    empty.style.padding = '8px';
    empty.textContent = 'Sin resultados.';
    list.appendChild(empty);
  }
}

// --- Modales ---
let modalBackdrop;
function ensureModal(){
  if(!modalBackdrop){
    modalBackdrop = document.createElement('div');
    modalBackdrop.className = 'modal-backdrop';
    modalBackdrop.innerHTML = `<div class="modal" id="modal"></div>`;
    document.body.appendChild(modalBackdrop);
    modalBackdrop.addEventListener('click', (e)=>{ if(e.target===modalBackdrop) closeModal(); });
  }
  return $('#modal', modalBackdrop);
}
function showModal(){ modalBackdrop.style.display='flex'; }
function closeModal(){ if(modalBackdrop) modalBackdrop.style.display='none'; }

// Copiar al portapapeles
async function copyToClipboard(text){
  try{
    if(navigator.clipboard && navigator.clipboard.writeText){
      await navigator.clipboard.writeText(text);
    }else{
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta);
      ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    }
    alert('Copiado.');
  }catch(e){ alert('No se pudo copiar.'); }
}

// ------- Notas -------
function formatTs(ts){
  try{
    return new Date(ts).toLocaleString('es-PR', {
      year:'numeric', month:'2-digit', day:'2-digit',
      hour:'2-digit', minute:'2-digit'
    });
  }catch{ return '';}
}

function getNotesFor(email){
  const notes = getNotes();
  const arr = notes[email?.toLowerCase()] || [];
  // más reciente arriba
  return arr.slice().sort((a,b)=> b.ts - a.ts);
}

function setNotesFor(email, arr){
  const lower = email?.toLowerCase();
  if(!lower) return;
  const notes = getNotes();
  notes[lower] = arr;
  setNotes(notes);
}

function addNote(email, text){
  if(!text.trim()) return;
  const arr = getNotesFor(email);
  arr.push({ text: text.trim(), ts: Date.now() });
  // guardar en orden ascendente internamente
  const asc = arr.slice().sort((a,b)=> a.ts - b.ts);
  setNotesFor(email, asc);
}

function deleteNoteAt(email, idxNewestFirst){
  const arr = getNotesFor(email);
  // nuestra vista está newest-first; mapear a índice real
  const asc = arr.slice().sort((a,b)=> a.ts - b.ts);
  const realIndex = asc.length - 1 - idxNewestFirst;
  asc.splice(realIndex, 1);
  setNotesFor(email, asc);
}

// ------- Contacto: ver/copy email + historial de notas -------
function openContactModal(c){
  const modal = ensureModal();
  modal.innerHTML = `
    <h3 style="margin:0 0 10px;">${c.nombre || '(Sin nombre)'}</h3>
    <div class="row"><div>Bloque</div><div>${c.bloque || ''}</div></div>
    <div class="row"><div>Salón/Oficina</div><div>${c.salon || ''}</div></div>
    <div class="row"><div>Email</div>
      <div style="display:flex; gap:8px; align-items:center;">
        <span>${c.email || ''}</span>
        <button class="btn" id="copyMail">Copiar</button>
      </div>
    </div>
    <div class="row"><div>Estudiantes</div><div>${c.estudiantes || ''}</div></div>

    <div class="row"><div>Agregar nota</div>
      <div>
        <textarea id="new_note" rows="3" placeholder="Escribe una anotación (se guardará con fecha y hora)."></textarea>
        <div class="actions" style="margin-top:8px;">
          <button class="btn primary" id="addNoteBtn">Guardar nota</button>
        </div>
      </div>
    </div>

    <div class="row" style="display:block;">
      <div style="font-weight:600; margin-bottom:8px;">Historial de notas</div>
      <div id="notesList" class="timeline"></div>
    </div>

    <div class="actions">
      <button class="btn" id="edit">Editar</button>
      <button class="btn danger" id="del">Eliminar</button>
      <button class="btn" id="close">Cerrar</button>
    </div>
    <div class="notice">Las notas y cambios se guardan en este dispositivo (localStorage).</div>
  `;

  $('#copyMail', modal).addEventListener('click', ()=> copyToClipboard(c.email || ''));
  $('#addNoteBtn', modal).addEventListener('click', ()=>{
    const text = $('#new_note', modal).value || '';
    if(!text.trim()){ alert('Escribe una nota.'); return; }
    addNote(c.email, text);
    $('#new_note', modal).value = '';
    renderNotesList(c.email, $('#notesList', modal));
  });
  $('#edit', modal).addEventListener('click', ()=>{ closeModal(); openEditModal(c); });
  $('#del', modal).addEventListener('click', ()=> deleteContact(c));
  $('#close', modal).addEventListener('click', closeModal);

  renderNotesList(c.email, $('#notesList', modal));
  showModal();
}

function renderNotesList(email, container){
  const notes = getNotesFor(email);
  container.innerHTML = '';
  if(!notes.length){
    const empty = document.createElement('div');
    empty.className = 'sub';
    empty.textContent = 'No hay notas aún.';
    container.appendChild(empty);
    return;
  }

  notes.forEach((n, i)=>{ // i = idx newest-first
    const div = document.createElement('div');
    div.className = 'note';
    div.innerHTML = `
      <div class="meta">
        <span>${formatTs(n.ts)}</span>
        <span style="display:flex; gap:8px;">
          <button class="btn" data-act="copy">Copiar</button>
          <button class="btn danger" data-act="del">Borrar</button>
        </span>
      </div>
      <div class="text">${escapeHtml(n.text)}</div>
    `;
    div.querySelector('[data-act="copy"]').addEventListener('click', ()=> copyToClipboard(n.text));
    div.querySelector('[data-act="del"]').addEventListener('click', ()=>{
      if(!confirm('¿Borrar esta nota?')) return;
      deleteNoteAt(email, i);
      renderNotesList(email, container);
    });
    container.appendChild(div);
  });
}

function escapeHtml(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escapeAttr(s){ return escapeHtml(s).replace(/"/g,'&quot;'); }

// ------- Editor (Agregar / Editar) -------
function openAddModal(){
  const modal = ensureModal();
  modal.innerHTML = getEditorHtml({
    title: 'Agregar contacto',
    bloque: state.bloque || 'TASK',
    nombre: '',
    salon: '',
    email: '',
    estudiantes: '',
    isEdit: false
  });
  bindEditorHandlers({ isEdit:false });
  showModal();
}

function openEditModal(c){
  const modal = ensureModal();
  modal.innerHTML = getEditorHtml({
    title: 'Editar contacto',
    bloque: c.bloque || 'TASK',
    nombre: c.nombre || '',
    salon: c.salon || '',
    email: c.email || '',
    estudiantes: c.estudiantes || '',
    originalEmail: c.email || '',
    isEdit: true
  });
  bindEditorHandlers({ isEdit:true, originalEmail: c.email || '' });
  showModal();
}

function getEditorHtml({title,bloque,nombre,salon,email,estudiantes,isEdit}){
  return `
    <h3 style="margin:0 0 10px;">${title}</h3>
    <div class="row">
      <div>Bloque</div>
      <div>
        <select id="edit_bloque">
          <option value="TASK" ${bloque==='TASK'?'selected':''}>TASK</option>
          <option value="Educación Especial" ${bloque==='Educación Especial'?'selected':''}>Educación Especial</option>
        </select>
      </div>
    </div>
    <div class="row"><div>Nombre</div><div><input id="edit_nombre" value="${escapeAttr(nombre)}" placeholder="Nombre y apellidos"></div></div>
    <div class="row"><div>Salón/Oficina</div><div><input id="edit_salon" value="${escapeAttr(salon)}" placeholder="Ej. M-3, Oficina TASK"></div></div>
    <div class="row"><div>Email</div><div><input id="edit_email" value="${escapeAttr(email)}" placeholder="nombre@mayaguezacademy.com"></div></div>
    <div class="row"><div>Estudiantes</div><div><input id="edit_estudiantes" value="${escapeAttr(estudiantes)}" placeholder="Notas sobre estudiantes"></div></div>
    <div class="actions">
      <button class="btn primary" id="saveEdit">${isEdit?'Guardar cambios':'Guardar'}</button>
      <button class="btn" id="cancel">Cancelar</button>
    </div>
  `;
}
function bindEditorHandlers({isEdit, originalEmail}){
  $('#saveEdit').addEventListener('click', ()=> saveEditor(isEdit, originalEmail));
  $('#cancel').addEventListener('click', closeModal);
}

function saveEditor(isEdit, originalEmail){
  const b = $('#edit_bloque').value.trim();
  const n = $('#edit_nombre').value.trim();
  const s = $('#edit_salon').value.trim();
  const e = $('#edit_email').value.trim();
  const st= $('#edit_estudiantes').value.trim();

  if(!n){ alert('Escribe el nombre.'); return; }
  if(!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)){ alert('Escribe un email válido.'); return; }

  const now = new Date();
  const fecha = `${now.getMonth()+1}/${now.getDate()}/${now.getFullYear()}`;
  const nuevo = { fecha, bloque: b, nombre: n, salon: s, email: e, estudiantes: st };

  let extras = getExtras();
  const deleted = getDeletedSet();

  if(isEdit){
    // quitar override previo por originalEmail
    const idxOld = extras.findIndex(x => (x.email||'').toLowerCase() === (originalEmail||'').toLowerCase());
    if(idxOld >= 0) extras.splice(idxOld,1);

    // si email cambió, también quitar de eliminados si estuviera
    if(originalEmail && originalEmail.toLowerCase() !== e.toLowerCase()){
      if(deleted.has(originalEmail.toLowerCase())) deleted.delete(originalEmail.toLowerCase());
    }
  } else {
    if(deleted.has(e.toLowerCase())) deleted.delete(e.toLowerCase()); // restaurar si estaba eliminado
  }

  // upsert por email
  const idx = extras.findIndex(x => (x.email||'').toLowerCase() === e.toLowerCase());
  if(idx >= 0) extras[idx] = nuevo; else extras.push(nuevo);

  setExtras(extras);
  setDeletedSet(deleted);

  closeModal();
  renderList(); // reordenar/actualizar
  alert(isEdit ? 'Cambios guardados.' : 'Contacto guardado.');
}

// ------- Eliminar + Deshacer -------
let toastEl, undoTimer = null, lastUndo = null;
function ensureToast(){
  if(!toastEl){
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.innerHTML = `
      <span id="toastMsg">Eliminado.</span>
      <button class="undo-btn" id="undoBtn">Deshacer</button>
    `;
    document.body.appendChild(toastEl);
    $('#undoBtn', toastEl).addEventListener('click', doUndo);
  }
}

function showToast(msg){
  $('#toastMsg', toastEl).textContent = msg || 'Hecho.';
  toastEl.classList.add('show');
  clearTimeout(undoTimer);
  undoTimer = setTimeout(()=> hideToast(), 5000);
}
function hideToast(){ toastEl?.classList.remove('show'); clearTimeout(undoTimer); undoTimer = null; }

function deleteContact(c){
  if(!confirm(`¿Eliminar a ${c.nombre || c.email}?`)) return;

  const email = (c.email||'').toLowerCase();
  let extras = getExtras();
  const idx = extras.findIndex(x => (x.email||'').toLowerCase() === email);
  let removedOverride = null;
  if(idx >= 0){ removedOverride = extras[idx]; extras.splice(idx,1); }

  const deleted = getDeletedSet();
  deleted.add(email);

  setExtras(extras);
  setDeletedSet(deleted);

  lastUndo = { type:'delete', email, removedOverride }; // para restaurar en undo
  renderList();
  closeModal();
  showToast('Contacto eliminado. (5s para deshacer)');
}

function doUndo(){
  if(!lastUndo) return;
  if(lastUndo.type === 'delete'){
    const email = lastUndo.email;
    const deleted = getDeletedSet();
    if(deleted.has(email)) deleted.delete(email);
    setDeletedSet(deleted);

    let extras = getExtras();
    if(lastUndo.removedOverride){
      const idx = extras.findIndex(x => (x.email||'').toLowerCase() === email);
      if(idx >= 0) extras[idx] = lastUndo.removedOverride; else extras.push(lastUndo.removedOverride);
      setExtras(extras);
    }
    renderList();
    showToast('Eliminación deshecha.');
    setTimeout(hideToast, 1500);
  }
  lastUndo = null;
}

// ------- PDF -------
async function loadScript(src){
  return new Promise((resolve, reject)=>{
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = ()=> reject(new Error('No se pudo cargar: ' + src));
    document.head.appendChild(s);
  });
}

// Carga jsPDF + autoTable solo una vez
let jsPdfReady = false;
async function ensureJsPdf(){
  if(jsPdfReady) return;
  await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
  await loadScript('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js');
  jsPdfReady = true;
}

function filenameWithTimestamp(prefix, ext){
  const t = new Date();
  const pad = n => String(n).padStart(2,'0');
  return `${prefix}-${t.getFullYear()}${pad(t.getMonth()+1)}${pad(t.getDate())}-${pad(t.getHours())}${pad(t.getMinutes())}${pad(t.getSeconds())}.${ext}`;
}

async function generatePdf(){
  try{
    await ensureJsPdf();
    const { jsPDF } = window.jspdf || {};
    if(!jsPDF){ alert('No se pudo inicializar PDF.'); return; }

    const doc = new jsPDF({ unit:'pt', format:'letter', compress:true });
    const margin = 40;
    let y = margin;

    // Cabecera
    doc.setFontSize(14);
    doc.text('Directorio — Educación Especial & TASK', margin, y);
    y += 16;
    doc.setFontSize(10);
    doc.text(`Actualizado: ${new Date().toLocaleString('es-PR')}`, margin, y);
    y += 8;

    // Preparar filas
    const all = loadContacts().sort((a,b)=>{
      const order = (a.bloque||'').localeCompare(b.bloque||'', 'es', {sensitivity:'base'});
      return order !== 0 ? order : sortByNameEs(a,b);
    });

    const notesMap = getNotes();
    const rows = all.map(c => {
      const ns = (notesMap[(c.email||'').toLowerCase()] || []).slice().sort((a,b)=> a.ts - b.ts);
      const notesText = ns.length
        ? ns.map(n => `• [${formatTs(n.ts)}] ${n.text}`).join('
')
        : '';
      return [
        c.bloque || '',
        c.nombre || '',
        c.salon || '',
        c.email || '',
        c.estudiantes || '',
        notesText
      ];
    });

    const options = {
      head: [['Bloque','Nombre','Salón/Oficina','Email','Estudiantes','Notas']],
      body: rows,
      startY: y + 8,
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 4, valign:'top' },
      headStyles: { fillColor: [17,24,39], textColor: 255 },
      bodyStyles: { lineColor: [220,220,220] },
      didDrawPage: ()=>{
        // Usar el mismo crédito que se ve en la app
        const footerText = document.getElementById('appCredit')?.textContent
          || 'App desarrollado por Miguel A. Cruz Torres';
        doc.setFontSize(9);
        doc.setTextColor(120);
        doc.text(footerText, margin, doc.internal.pageSize.getHeight() - 20);
      }
    };

    if(typeof doc.autoTable === 'function'){
      doc.autoTable(options);
    } else if (window.autoTable){
      window.autoTable(doc, options);
    } else {
      alert('No se pudo cargar el módulo de tablas para PDF.');
      return;
    }

    doc.save(filenameWithTimestamp('directorio-ee-task', 'pdf'));
  }catch(e){
    alert('No se pudo generar el PDF: ' + (e?.message || e));
  }
}

// Primer render
render();
