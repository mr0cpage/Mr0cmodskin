/**
 * app.js — MR0C Skin Studio
 * Three.js r134 · Ranked Surfers Skin Paint mesh
 * Target: Vercel static deploy · Android/iOS/Desktop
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
  meshLoaded:  false,
};

/* ═══════════════════════════════
   DOM REFS
═══════════════════════════════ */
const $ = id => document.getElementById(id);

const els = {
  canvas3d:       $('canvas-3d'),
  canvasUV:       $('canvas-uv-overlay'),
  canvasPaint:    $('canvas-paint'),
  loading3d:      $('loading-3d'),
  meshBanner:     $('mesh-banner'),
  inputMesh:      $('input-mesh'),
  inputTexture:   $('input-texture'),
  btnResetCam:    $('btn-reset-cam'),
  btnToggleUV:    $('btn-toggle-uv'),
  btnDlUV:        $('btn-dl-uv'),
  btnExport:      $('btn-export'),
  btnUndo:        $('btn-undo'),
  btnRedo:        $('btn-redo'),
  btnClear:       $('btn-clear'),
  toolBrush:      $('tool-brush'),
  toolEraser:     $('tool-eraser'),
  colorPicker:    $('color-picker'),
  brushSize:      $('brush-size'),
  brushSizeVal:   $('brush-size-val'),
  brushOpacity:   $('brush-opacity'),
  brushOpacityVal:$('brush-opacity-val'),
  toast:          $('toast'),
};

/* ═══════════════════════════════
   PAINT CANVAS (2D)
═══════════════════════════════ */
const paintCtx = els.canvasPaint.getContext('2d', { willReadFrequently: true });
paintCtx.fillStyle = 'rgba(255,255,255,0)';
paintCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);

// Undo / Redo stacks
const undoStack = [];
const redoStack = [];

function saveSnapshot() {
  const data = paintCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE);
  undoStack.push(data);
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
  const rect  = els.canvasPaint.getBoundingClientRect();
  const scaleX = TEX_SIZE / rect.width;
  const scaleY = TEX_SIZE / rect.height;
  const src = e.touches ? e.touches[0] : e;
  return {
    x: (src.clientX - rect.left) * scaleX,
    y: (src.clientY - rect.top)  * scaleY,
  };
}

function drawStroke(from, to) {
  const ctx  = paintCtx;
  const size = state.brushSize;

  ctx.save();
  ctx.globalAlpha       = state.opacity;
  ctx.globalCompositeOperation = state.tool === 'eraser'
    ? 'destination-out'
    : 'source-over';
  ctx.strokeStyle = state.color;
  ctx.lineWidth   = size;
  ctx.lineCap     = 'round';
  ctx.lineJoin    = 'round';

  ctx.beginPath();
  if (from) {
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
  } else {
    ctx.moveTo(to.x - 0.1, to.y);
    ctx.lineTo(to.x, to.y);
  }
  ctx.stroke();
  ctx.restore();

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
   THREE.JS 3D PREVIEW
═══════════════════════════════ */
let renderer, scene, camera, mesh3d, canvasTex, uvScene, uvCamera;

function initThree() {
  const wrap = els.canvas3d.parentElement;

  renderer = new THREE.WebGLRenderer({
    canvas:    els.canvas3d,
    antialias: true,
    alpha:     false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x080a10);
  resizeRenderer();

  scene  = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  resetCamera();

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
  dirLight.position.set(1.5, 3, 2);
  scene.add(dirLight);
  const fillLight = new THREE.DirectionalLight(0x4488ff, 0.3);
  fillLight.position.set(-2, 0, -1);
  scene.add(fillLight);

  // Canvas texture driven by the paint canvas
  canvasTex = new THREE.CanvasTexture(els.canvasPaint);
  canvasTex.flipY = true;

  renderer.setAnimationLoop(renderLoop);
  window.addEventListener('resize', resizeRenderer);
}

function resizeRenderer() {
  const wrap = els.canvas3d.parentElement;
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  renderer.setSize(w, h, false);
  if (camera) {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

function renderLoop() {
  if (canvasTex) canvasTex.needsUpdate = true;
  renderer.render(scene, camera);
}

/* ── Orbit controls (manual) ── */
let _dragging = false;
let _lastX    = 0;
let _lastY    = 0;
let _theta    = 0.4;   // horizontal angle (radians)
let _phi      = 1.1;   // vertical angle (radians)
let _radius   = 2.4;
const _target = new THREE.Vector3(0, 0.6, 0);

function resetCamera() {
  _theta  = 0.4;
  _phi    = 1.1;
  _radius = 2.4;
  updateCameraPos();
}

function updateCameraPos() {
  _phi = Math.max(0.1, Math.min(Math.PI - 0.1, _phi));
  camera.position.set(
    _target.x + _radius * Math.sin(_phi) * Math.sin(_theta),
    _target.y + _radius * Math.cos(_phi),
    _target.z + _radius * Math.sin(_phi) * Math.cos(_theta),
  );
  camera.lookAt(_target);
}

function getEventXY(e) {
  if (e.touches && e.touches.length > 0) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  return { x: e.clientX, y: e.clientY };
}

// Mouse orbit
els.canvas3d.addEventListener('mousedown', e => {
  _dragging = true;
  const p = getEventXY(e);
  _lastX = p.x; _lastY = p.y;
});
window.addEventListener('mousemove', e => {
  if (!_dragging) return;
  const dx = e.clientX - _lastX;
  const dy = e.clientY - _lastY;
  _theta -= dx * 0.007;
  _phi   -= dy * 0.007;
  updateCameraPos();
  _lastX = e.clientX; _lastY = e.clientY;
});
window.addEventListener('mouseup', () => { _dragging = false; });

// Zoom via wheel
els.canvas3d.addEventListener('wheel', e => {
  e.preventDefault();
  _radius = Math.max(0.5, Math.min(10, _radius + e.deltaY * 0.003));
  updateCameraPos();
}, { passive: false });

// Touch orbit + pinch zoom
let _touches = [];
let _prevDist = 0;

els.canvas3d.addEventListener('touchstart', e => {
  e.preventDefault();
  _touches = [...e.touches];
  if (_touches.length === 1) {
    _dragging = true;
    _lastX = _touches[0].clientX;
    _lastY = _touches[0].clientY;
  }
  if (_touches.length === 2) {
    _dragging = false;
    _prevDist = Math.hypot(
      _touches[1].clientX - _touches[0].clientX,
      _touches[1].clientY - _touches[0].clientY,
    );
  }
}, { passive: false });

els.canvas3d.addEventListener('touchmove', e => {
  e.preventDefault();
  if (e.touches.length === 1 && _dragging) {
    const dx = e.touches[0].clientX - _lastX;
    const dy = e.touches[0].clientY - _lastY;
    _theta -= dx * 0.007;
    _phi   -= dy * 0.007;
    updateCameraPos();
    _lastX = e.touches[0].clientX;
    _lastY = e.touches[0].clientY;
  }
  if (e.touches.length === 2) {
    const d = Math.hypot(
      e.touches[1].clientX - e.touches[0].clientX,
      e.touches[1].clientY - e.touches[0].clientY,
    );
    _radius = Math.max(0.5, Math.min(10, _radius - (d - _prevDist) * 0.008));
    updateCameraPos();
    _prevDist = d;
  }
}, { passive: false });

els.canvas3d.addEventListener('touchend', e => {
  e.preventDefault();
  if (e.touches.length === 0) _dragging = false;
}, { passive: false });

/* ═══════════════════════════════
   MESH LOADER
═══════════════════════════════ */
function buildGeometry(data) {
  /*
   * data.pos : flat float array [x,y,z, x,y,z, ...] — 1029 verts
   * data.uv  : flat float array [u,v, u,v, ...]     — 1029 pairs
   * data.idx : flat int array   [i0,i1,i2, ...]     — 1604 triangles
   */
  const pos = new Float32Array(data.pos);
  const uv  = new Float32Array(data.uv);
  const idx = new Uint16Array(data.idx);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv',       new THREE.BufferAttribute(uv,  2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  // Centre + normalise into ~1 unit height
  geo.computeBoundingBox();
  const box    = geo.boundingBox;
  const centre = new THREE.Vector3();
  box.getCenter(centre);
  const size   = new THREE.Vector3();
  box.getSize(size);
  const scale  = 1.4 / size.y;

  geo.translate(-centre.x, -box.min.y, -centre.z);
  geo.scale(scale, scale, scale);

  return geo;
}

function attachMesh(geo) {
  if (mesh3d) {
    scene.remove(mesh3d);
    mesh3d.geometry.dispose();
    mesh3d.material.dispose();
  }

  const mat = new THREE.MeshStandardMaterial({
    map:          canvasTex,
    side:         THREE.DoubleSide,
    roughness:    0.8,
    metalness:    0.0,
    transparent:  true,
    alphaTest:    0.01,
  });

  mesh3d = new THREE.Mesh(geo, mat);
  scene.add(mesh3d);
  state.meshLoaded = true;
  els.loading3d.classList.add('hidden');
  toast('Mesh đã tải ✓');
}

function buildUVOverlay(data) {
  const idx = data.idx;
  const uv  = data.uv;
  const w   = els.canvasUV.width  = els.canvasUV.offsetWidth  || TEX_SIZE;
  const h   = els.canvasUV.height = els.canvasUV.offsetHeight || TEX_SIZE;
  const ctx = els.canvasUV.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth   = 0.6;
  ctx.globalAlpha = 0.8;

  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i+1], c = idx[i+2];
    const ax = uv[a*2]   * w, ay = (1 - uv[a*2+1]) * h;
    const bx = uv[b*2]   * w, by = (1 - uv[b*2+1]) * h;
    const cx = uv[c*2]   * w, cy = (1 - uv[c*2+1]) * h;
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
    const a = idx[i], b = idx[i+1], c2 = idx[i+2];
    ctx.beginPath();
    ctx.moveTo( uv[a*2]   * TEX_SIZE, (1 - uv[a*2+1]) * TEX_SIZE);
    ctx.lineTo( uv[b*2]   * TEX_SIZE, (1 - uv[b*2+1]) * TEX_SIZE);
    ctx.lineTo( uv[c2*2]  * TEX_SIZE, (1 - uv[c2*2+1])* TEX_SIZE);
    ctx.closePath();
    ctx.stroke();
  }

  const a = document.createElement('a');
  a.href     = c.toDataURL('image/png');
  a.download = 'uv-template.png';
  a.click();
}

async function loadMesh(source) {
  /* source: URL string or File object */
  els.loading3d.classList.remove('hidden');
  try {
    let data;
    if (typeof source === 'string') {
      const res = await fetch(source);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } else {
      const text = await source.text();
      data = JSON.parse(text);
    }

    // Validate minimal structure
    if (!data.pos || !data.uv || !data.idx) {
      throw new Error('mesh.json thiếu trường pos/uv/idx');
    }

    attachMesh(buildGeometry(data));
    buildUVOverlay(data);

    // Store for UV download
    window._meshData = data;

  } catch (err) {
    console.warn('[MR0C] Mesh load failed:', err.message);
    els.loading3d.classList.add('hidden');

    if (typeof source === 'string') {
      // Show banner to upload manually
      els.meshBanner.classList.remove('hidden');
      toast('Không tải được mesh — dùng banner để upload');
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
   EXPORT
═══════════════════════════════ */
function exportPNG() {
  // Flatten: white bg + paint layer
  const out  = document.createElement('canvas');
  out.width  = TEX_SIZE;
  out.height = TEX_SIZE;
  const ctx  = out.getContext('2d');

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

els.toolBrush.addEventListener('click', () => setTool('brush'));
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

els.btnToggleUV.addEventListener('click', () => {
  state.uvVisible = !state.uvVisible;
  els.canvasUV.classList.toggle('hidden', !state.uvVisible);
  els.btnToggleUV.style.color = state.uvVisible ? '#00e5ff' : '';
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

// Upload texture PNG/JPG/WebP
els.inputTexture.addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    paintCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    paintCtx.drawImage(img, 0, 0, TEX_SIZE, TEX_SIZE);
    URL.revokeObjectURL(url);
    syncTexture();
    toast('Texture đã tải ✓');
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
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    // Fix Three.js canvas size after tab switch
    if (btn.dataset.tab === 'tab-3d') setTimeout(resizeRenderer, 10);
  });
});

/* ═══════════════════════════════
   TOAST UTILITY
═══════════════════════════════ */
let _toastTimer;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2500);
}

/* ═══════════════════════════════
   BOOT
═══════════════════════════════ */
(function boot() {
  initThree();
  loadMesh(MESH_URL);
})();
