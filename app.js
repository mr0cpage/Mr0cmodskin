/**
 * app.js — MR0C Skin Studio v2
 * Three.js r134 · Ranked Surfers Skin Paint mesh
 * Fix: UV overlay → paint canvas (not 3D canvas)
 *      Wireframe → EdgesGeometry on 3D mesh
 *      Banner → auto-hide on successful mesh load
 */

'use strict';

/* ═══════════════════════════════
   CONSTANTS
═══════════════════════════════ */
const MESH_URL   = 'https://rankedsurfers.com/game/releases/b0a355f0d170feb02745/skin-paint/mesh.json';
const TEX_SIZE   = 512;
const UNDO_LIMIT = 50;

/* ═══════════════════════════════
   STATE
═══════════════════════════════ */
const state = {
  tool:        'brush',
  color:       '#ff3300',
  brushSize:   12,
  opacity:     1.0,
  uvVisible:   false,
  wireframe:   false,
  meshLoaded:  false,
};

/* ═══════════════════════════════
   DOM REFS
═══════════════════════════════ */
const $ = id => document.getElementById(id);

const els = {
  canvas3d:        $('canvas-3d'),
  canvasUV:        $('canvas-uv-overlay'),
  canvasPaint:     $('canvas-paint'),
  loading3d:       $('loading-3d'),
  meshBanner:      $('mesh-banner'),
  inputMesh:       $('input-mesh'),
  inputTexture:    $('input-texture'),
  btnResetCam:     $('btn-reset-cam'),
  btnWireframe:    $('btn-wireframe'),
  btnExport:       $('btn-export'),
  btnUndo:         $('btn-undo'),
  btnRedo:         $('btn-redo'),
  btnClear:        $('btn-clear'),
  btnToggleUV:     $('btn-toggle-uv'),
  btnDlUV:         $('btn-dl-uv'),
  toolBrush:       $('tool-brush'),
  toolEraser:      $('tool-eraser'),
  colorPicker:     $('color-picker'),
  brushSize:       $('brush-size'),
  brushSizeVal:    $('brush-size-val'),
  brushOpacity:    $('brush-opacity'),
  brushOpacityVal: $('brush-opacity-val'),
  toast:           $('toast'),
};

/* ═══════════════════════════════
   PAINT CANVAS (2D)
═══════════════════════════════ */
const paintCtx = els.canvasPaint.getContext('2d', { willReadFrequently: true });
paintCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);

/* ── Undo / Redo ── */
const undoStack = [];
const redoStack = [];

function saveSnapshot() {
  undoStack.push(paintCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE));
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
  redoStack.length = 0;
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(paintCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE));
  paintCtx.putImageData(undoStack.pop(), 0, 0);
  syncTexture();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(paintCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE));
  paintCtx.putImageData(redoStack.pop(), 0, 0);
  syncTexture();
}

/* ── Paint events ── */
let painting = false;
let lastPt   = null;

function getCanvasPoint(e) {
  const rect   = els.canvasPaint.getBoundingClientRect();
  const scaleX = TEX_SIZE / rect.width;
  const scaleY = TEX_SIZE / rect.height;
  const src    = (e.touches && e.touches.length) ? e.touches[0] : e;
  return {
    x: (src.clientX - rect.left) * scaleX,
    y: (src.clientY - rect.top)  * scaleY,
  };
}

function drawStroke(from, to) {
  paintCtx.save();
  paintCtx.globalAlpha              = state.opacity;
  paintCtx.globalCompositeOperation = state.tool === 'eraser' ? 'destination-out' : 'source-over';
  paintCtx.strokeStyle = state.color;
  paintCtx.lineWidth   = state.brushSize;
  paintCtx.lineCap     = 'round';
  paintCtx.lineJoin    = 'round';
  paintCtx.beginPath();
  if (from) { paintCtx.moveTo(from.x, from.y); }
  else       { paintCtx.moveTo(to.x - 0.1, to.y); }
  paintCtx.lineTo(to.x, to.y);
  paintCtx.stroke();
  paintCtx.restore();
  syncTexture();
}

function onPaintStart(e) {
  e.preventDefault();
  painting = true;
  saveSnapshot();
  lastPt = getCanvasPoint(e);
  drawStroke(null, lastPt);
}
function onPaintMove(e) {
  if (!painting) return;
  e.preventDefault();
  const pt = getCanvasPoint(e);
  drawStroke(lastPt, pt);
  lastPt = pt;
}
function onPaintEnd(e) {
  if (!painting) return;
  e.preventDefault();
  painting = false;
  lastPt   = null;
}

els.canvasPaint.addEventListener('mousedown',  onPaintStart);
els.canvasPaint.addEventListener('mousemove',  onPaintMove);
els.canvasPaint.addEventListener('mouseup',    onPaintEnd);
els.canvasPaint.addEventListener('mouseleave', onPaintEnd);
els.canvasPaint.addEventListener('touchstart', onPaintStart, { passive: false });
els.canvasPaint.addEventListener('touchmove',  onPaintMove,  { passive: false });
els.canvasPaint.addEventListener('touchend',   onPaintEnd,   { passive: false });

/* ═══════════════════════════════
   UV OVERLAY — on paint canvas
═══════════════════════════════ */
function buildUVOverlay(data) {
  const idx = data.idx;
  const uv  = data.uv;
  const W   = TEX_SIZE;
  const H   = TEX_SIZE;
  const ctx = els.canvasUV.getContext('2d');

  els.canvasUV.width  = W;
  els.canvasUV.height = H;
  ctx.clearRect(0, 0, W, H);

  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth   = 0.8;
  ctx.globalAlpha = 0.9;

  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    // UV v is flipped: game UV (0,0) = bottom-left; canvas (0,0) = top-left
    const ax = uv[a * 2]     * W,  ay = (1 - uv[a * 2 + 1]) * H;
    const bx = uv[b * 2]     * W,  by = (1 - uv[b * 2 + 1]) * H;
    const cx = uv[c * 2]     * W,  cy = (1 - uv[c * 2 + 1]) * H;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.stroke();
  }
}

function downloadUVTemplate(data) {
  const c   = document.createElement('canvas');
  c.width   = TEX_SIZE;
  c.height  = TEX_SIZE;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 0.8;

  const idx = data.idx;
  const uv  = data.uv;
  for (let i = 0; i < idx.length; i += 3) {
    const a  = idx[i], b = idx[i + 1], c2 = idx[i + 2];
    ctx.beginPath();
    ctx.moveTo(uv[a  * 2]  * TEX_SIZE, (1 - uv[a  * 2 + 1]) * TEX_SIZE);
    ctx.lineTo(uv[b  * 2]  * TEX_SIZE, (1 - uv[b  * 2 + 1]) * TEX_SIZE);
    ctx.lineTo(uv[c2 * 2]  * TEX_SIZE, (1 - uv[c2 * 2 + 1]) * TEX_SIZE);
    ctx.closePath();
    ctx.stroke();
  }
  const a = document.createElement('a');
  a.href     = c.toDataURL('image/png');
  a.download = 'uv-template.png';
  a.click();
}

/* ═══════════════════════════════
   THREE.JS 3D PREVIEW
═══════════════════════════════ */
let renderer, scene, camera, mesh3d, wireframeMesh, canvasTex;

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas: els.canvas3d, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x080a10);
  resizeRenderer();

  scene  = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  resetCamera();

  // Lights
  scene.add(new THREE.AmbientLight(0xffffff, 0.65));
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(1.5, 3, 2);
  scene.add(dir);
  const fill = new THREE.DirectionalLight(0x4488ff, 0.3);
  fill.position.set(-2, 0, -1);
  scene.add(fill);

  // CanvasTexture — lives on the paint canvas
  canvasTex        = new THREE.CanvasTexture(els.canvasPaint);
  canvasTex.flipY  = true;        // Three.js default; matches UV v-flip in paint

  renderer.setAnimationLoop(renderLoop);
  window.addEventListener('resize', resizeRenderer);
}

function resizeRenderer() {
  const wrap = els.canvas3d.parentElement;
  const w = wrap.clientWidth  || 1;
  const h = wrap.clientHeight || 1;
  renderer.setSize(w, h, false);
  if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
}

function renderLoop() {
  if (canvasTex) canvasTex.needsUpdate = true;
  renderer.render(scene, camera);
}

/* ── Orbit (manual spherical) ── */
let _drag = false, _lastX = 0, _lastY = 0;
let _theta = 0.3, _phi = 1.05, _radius = 2.4;
const _target = new THREE.Vector3(0, 0.6, 0);

function resetCamera() {
  _theta = 0.3; _phi = 1.05; _radius = 2.4;
  updateCam();
}
function updateCam() {
  _phi = Math.max(0.05, Math.min(Math.PI - 0.05, _phi));
  camera.position.set(
    _target.x + _radius * Math.sin(_phi) * Math.sin(_theta),
    _target.y + _radius * Math.cos(_phi),
    _target.z + _radius * Math.sin(_phi) * Math.cos(_theta),
  );
  camera.lookAt(_target);
}

// Mouse
els.canvas3d.addEventListener('mousedown', e => {
  _drag = true; _lastX = e.clientX; _lastY = e.clientY;
});
window.addEventListener('mousemove', e => {
  if (!_drag) return;
  _theta -= (e.clientX - _lastX) * 0.007;
  _phi   -= (e.clientY - _lastY) * 0.007;
  updateCam();
  _lastX = e.clientX; _lastY = e.clientY;
});
window.addEventListener('mouseup', () => { _drag = false; });
els.canvas3d.addEventListener('wheel', e => {
  e.preventDefault();
  _radius = Math.max(0.5, Math.min(10, _radius + e.deltaY * 0.003));
  updateCam();
}, { passive: false });

// Touch
let _prevDist = 0;
els.canvas3d.addEventListener('touchstart', e => {
  e.preventDefault();
  if (e.touches.length === 1) { _drag = true; _lastX = e.touches[0].clientX; _lastY = e.touches[0].clientY; }
  if (e.touches.length === 2) {
    _drag = false;
    _prevDist = Math.hypot(e.touches[1].clientX - e.touches[0].clientX,
                           e.touches[1].clientY - e.touches[0].clientY);
  }
}, { passive: false });
els.canvas3d.addEventListener('touchmove', e => {
  e.preventDefault();
  if (e.touches.length === 1 && _drag) {
    _theta -= (e.touches[0].clientX - _lastX) * 0.007;
    _phi   -= (e.touches[0].clientY - _lastY) * 0.007;
    updateCam();
    _lastX = e.touches[0].clientX; _lastY = e.touches[0].clientY;
  }
  if (e.touches.length === 2) {
    const d = Math.hypot(e.touches[1].clientX - e.touches[0].clientX,
                         e.touches[1].clientY - e.touches[0].clientY);
    _radius = Math.max(0.5, Math.min(10, _radius - (d - _prevDist) * 0.008));
    updateCam(); _prevDist = d;
  }
}, { passive: false });
els.canvas3d.addEventListener('touchend', e => {
  e.preventDefault();
  if (e.touches.length === 0) _drag = false;
}, { passive: false });

/* ── Wireframe toggle ── */
function toggleWireframe() {
  state.wireframe = !state.wireframe;
  if (wireframeMesh) wireframeMesh.visible = state.wireframe;
  els.btnWireframe.classList.toggle('active-uv', state.wireframe);
  // Also dim the main mesh slightly when wireframe is on so edges are visible
  if (mesh3d) mesh3d.material.opacity = state.wireframe ? 0.85 : 1.0;
}

/* ═══════════════════════════════
   MESH — build & attach
═══════════════════════════════ */
function buildGeometry(data) {
  const pos = new Float32Array(data.pos);
  const uv  = new Float32Array(data.uv);
  const idx = new Uint16Array(data.idx);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv',       new THREE.BufferAttribute(uv,  2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  // Normalise: centre at floor, scale to ~1.4 units tall
  geo.computeBoundingBox();
  const box  = geo.boundingBox;
  const cx   = (box.max.x + box.min.x) / 2;
  const cz   = (box.max.z + box.min.z) / 2;
  const h    = box.max.y - box.min.y;
  const sc   = 1.4 / h;
  geo.translate(-cx, -box.min.y, -cz);
  geo.scale(sc, sc, sc);
  return geo;
}

function attachMesh(geo) {
  // Remove old
  if (mesh3d)        { scene.remove(mesh3d);        mesh3d.geometry.dispose();        mesh3d.material.dispose(); }
  if (wireframeMesh) { scene.remove(wireframeMesh);  wireframeMesh.geometry.dispose(); wireframeMesh.material.dispose(); }

  // Textured mesh
  const mat = new THREE.MeshStandardMaterial({
    map:         canvasTex,
    side:        THREE.DoubleSide,
    roughness:   0.75,
    metalness:   0.0,
    transparent: true,
    alphaTest:   0.01,
  });
  mesh3d = new THREE.Mesh(geo, mat);
  scene.add(mesh3d);

  // Wireframe edges (EdgesGeometry — only real edges, no diagonals noise)
  const edges    = new THREE.EdgesGeometry(geo, 15); // 15° threshold
  const edgeMat  = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 });
  wireframeMesh  = new THREE.LineSegments(edges, edgeMat);
  wireframeMesh.visible = state.wireframe;
  scene.add(wireframeMesh);

  state.meshLoaded = true;
  els.loading3d.classList.add('hidden');
  // Hide CORS banner — mesh is loaded (whether from URL or upload)
  els.meshBanner.classList.add('hidden');
  document.body.classList.remove('has-banner');
  toast('Mesh đã tải ✓');
}

/* ═══════════════════════════════
   MESH LOADER
═══════════════════════════════ */
async function loadMesh(source) {
  els.loading3d.classList.remove('hidden');
  try {
    let data;
    if (typeof source === 'string') {
      const res = await fetch(source);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } else {
      data = JSON.parse(await source.text());
    }

    if (!data.pos || !data.uv || !data.idx) throw new Error('mesh.json thiếu trường pos/uv/idx');

    attachMesh(buildGeometry(data));
    buildUVOverlay(data);
    window._meshData = data;

  } catch (err) {
    console.warn('[MR0C] Mesh load failed:', err.message);
    els.loading3d.classList.add('hidden');
    if (typeof source === 'string') {
      // Show banner for manual upload
      els.meshBanner.classList.remove('hidden');
      document.body.classList.add('has-banner');
    } else {
      toast('Lỗi đọc file: ' + err.message);
    }
  }
}

/* ── Sync paint canvas → Three.js texture ── */
function syncTexture() {
  if (canvasTex) canvasTex.needsUpdate = true;
}

/* ═══════════════════════════════
   EXPORT PNG 512×512
═══════════════════════════════ */
function exportPNG() {
  const out   = document.createElement('canvas');
  out.width   = TEX_SIZE;
  out.height  = TEX_SIZE;
  const ctx   = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  ctx.drawImage(els.canvasPaint, 0, 0);
  const a   = document.createElement('a');
  a.href    = out.toDataURL('image/png');
  a.download = 'skin-texture.png';
  a.click();
  toast('Đã xuất skin-texture.png ✓');
}

/* ═══════════════════════════════
   TOOL BINDINGS
═══════════════════════════════ */
function setTool(t) {
  state.tool = t;
  els.toolBrush.classList.toggle('active',  t === 'brush');
  els.toolEraser.classList.toggle('active', t === 'eraser');
}

els.toolBrush.addEventListener('click',  () => setTool('brush'));
els.toolEraser.addEventListener('click', () => setTool('eraser'));

els.colorPicker.addEventListener('input', e => { state.color = e.target.value; });

els.brushSize.addEventListener('input', e => {
  state.brushSize = +e.target.value;
  els.brushSizeVal.textContent = e.target.value;
});

els.brushOpacity.addEventListener('input', e => {
  state.opacity = e.target.value / 100;
  els.brushOpacityVal.textContent = e.target.value;
});

els.btnUndo.addEventListener('click', undo);
els.btnRedo.addEventListener('click', redo);

els.btnClear.addEventListener('click', () => {
  if (!confirm('Xoá toàn bộ texture?')) return;
  saveSnapshot();
  paintCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
  syncTexture();
});

els.btnExport.addEventListener('click', exportPNG);
els.btnResetCam.addEventListener('click', resetCamera);
els.btnWireframe.addEventListener('click', toggleWireframe);

// UV overlay on paint canvas
els.btnToggleUV.addEventListener('click', () => {
  state.uvVisible = !state.uvVisible;
  els.canvasUV.classList.toggle('hidden', !state.uvVisible);
  els.btnToggleUV.classList.toggle('active-uv', state.uvVisible);
  if (state.uvVisible && window._meshData) buildUVOverlay(window._meshData);
});

els.btnDlUV.addEventListener('click', () => {
  if (!window._meshData) { toast('Mesh chưa tải'); return; }
  downloadUVTemplate(window._meshData);
});

// Upload mesh.json
els.inputMesh.addEventListener('change', e => {
  if (e.target.files[0]) loadMesh(e.target.files[0]);
});

// Upload texture PNG/JPG/WebP → draws onto paint canvas, switches to paint tab
els.inputTexture.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    saveSnapshot();
    paintCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    // Draw without flipping — paint canvas is what user paints on,
    // Three.js flipY handles the UV flip for the 3D view automatically
    paintCtx.drawImage(img, 0, 0, TEX_SIZE, TEX_SIZE);
    URL.revokeObjectURL(url);
    syncTexture();
    // Switch to paint tab so user sees the texture on the UV canvas
    switchTab('tab-paint');
    toast('Texture đã tải — đang ở tab Paint ✓');
  };
  img.onerror = () => toast('Không đọc được ảnh');
  img.src = url;
});

/* Keyboard shortcuts */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) { e.preventDefault(); redo(); }
  if (e.key === 'b') setTool('brush');
  if (e.key === 'e') setTool('eraser');
});

/* ═══════════════════════════════
   MOBILE TABS
═══════════════════════════════ */
function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  document.querySelectorAll('.panel').forEach(p => {
    p.classList.toggle('active', p.id === tabId);
  });
  if (tabId === 'tab-3d') setTimeout(resizeRenderer, 10);
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

/* ═══════════════════════════════
   TOAST
═══════════════════════════════ */
let _tt;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(_tt);
  _tt = setTimeout(() => els.toast.classList.add('hidden'), 2600);
}

/* ═══════════════════════════════
   BOOT
═══════════════════════════════ */
(function boot() {
  initThree();
  loadMesh(MESH_URL);
})();
