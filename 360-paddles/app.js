/* ============================================================
   360 PADDLES — Customizer
   ============================================================ */

const COLORS = [
  { name:'Black',   hex:'#1a1a1a' },
  { name:'White',   hex:'#f4f4f4', cls:'white' },
  { name:'Gray',    hex:'#7a7a7a' },
  { name:'Navy',    hex:'#1a2a4a' },
  { name:'Blue',    hex:'#2456c4' },
  { name:'Teal',    hex:'#1ec3c3' },
  { name:'Lilac',   hex:'#b89cd9' },
  { name:'Pink',    hex:'#f49ec0' },
  { name:'Red',     hex:'#d12a2a' },
  { name:'Orange',  hex:'#ee7a2a' },
  { name:'Yellow',  hex:'#f4d12a' },
  { name:'Lime',    hex:'#8be03a' },
];

const state = {
  material: 'carbon',
  edgeColor: '#1a1a1a', edgeColorName: 'Black',
  gripColor: '#1a1a1a', gripColorName: 'Black',
  target: 'edge',
  gripStyle: 'STANDARD',
  uploadedTexture: null,
  uploadedName: null,
  text: '',
  view: 'front',
};

/* COLOR SWATCHES */
const colorGrid = document.getElementById('colorGrid');
COLORS.forEach((c) => {
  const sw = document.createElement('div');
  sw.className = 'color-sw' + (c.cls ? ' ' + c.cls : '') + (c.hex === state.edgeColor ? ' active' : '');
  sw.style.background = c.hex;
  sw.dataset.hex = c.hex;
  sw.dataset.name = c.name;
  sw.title = c.name;
  sw.addEventListener('click', () => {
    if (state.target === 'edge') {
      state.edgeColor = c.hex; state.edgeColorName = c.name;
    } else {
      state.gripColor = c.hex; state.gripColorName = c.name;
    }
    document.querySelectorAll('.color-sw').forEach(s => s.classList.remove('active'));
    sw.classList.add('active');
    updatePaddleColors();
    updateSummary();
  });
  colorGrid.appendChild(sw);
});

document.querySelectorAll('.target-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.target-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    state.target = tab.dataset.target;
    const cur = state.target === 'edge' ? state.edgeColor : state.gripColor;
    document.querySelectorAll('.color-sw').forEach(s => {
      s.classList.toggle('active', s.dataset.hex === cur);
    });
  });
});

/* MATERIAL */
document.querySelectorAll('.mat').forEach(m => {
  m.addEventListener('click', () => {
    document.querySelectorAll('.mat').forEach(x => x.classList.remove('active'));
    m.classList.add('active');
    state.material = m.dataset.mat;
    updatePaddleFace();
    updateSummary();
  });
});

/* UPLOAD */
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
const uploadedFile = document.getElementById('uploadedFile');
const uploadedThumb = document.getElementById('uploadedThumb');
const uploadedName = document.getElementById('uploadedName');

uploadZone.addEventListener('click', () => fileInput.click());
['dragover', 'dragenter'].forEach(ev => uploadZone.addEventListener(ev, e => { e.preventDefault(); uploadZone.classList.add('dragover'); }));
['dragleave', 'drop'].forEach(ev => uploadZone.addEventListener(ev, e => { e.preventDefault(); uploadZone.classList.remove('dragover'); }));
uploadZone.addEventListener('drop', e => { if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]); });
fileInput.addEventListener('change', e => { if (e.target.files.length) handleFile(e.target.files[0]); });
document.getElementById('removeUpload').addEventListener('click', (e) => {
  e.stopPropagation();
  state.uploadedTexture = null;
  state.uploadedName = null;
  uploadedFile.style.display = 'none';
  fileInput.value = '';
  updatePaddleFace();
  updateSummary();
});
function handleFile(file) {
  if (!file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = ev => {
    state.uploadedTexture = ev.target.result;
    state.uploadedName = file.name;
    uploadedThumb.style.backgroundImage = `url(${ev.target.result})`;
    uploadedName.textContent = file.name;
    uploadedFile.style.display = 'flex';
    updatePaddleFace();
    updateSummary();
  };
  reader.readAsDataURL(file);
}

document.getElementById('gripStyle').addEventListener('change', e => { state.gripStyle = e.target.value; updateSummary(); });
document.getElementById('paddleText').addEventListener('input', e => { state.text = e.target.value; updatePaddleFace(); updateSummary(); });

document.querySelectorAll('.view-thumb').forEach(t => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.view-thumb').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    state.view = t.dataset.view;
    snapToView(state.view);
  });
});

/* ============================================================
   THREE.JS
   ============================================================ */
let scene, camera, renderer, paddleGroup;
let faceMesh, gripMesh, throatMesh;
let autoRotate = true;
let targetRotY = 0, targetRotX = 0;
let currentRotY = 0, currentRotX = 0;
let isDragging = false, lastX, lastY;
let lastInteractionTime = Date.now();

const canvas = document.getElementById('paddleCanvas');

function setLoadingProgress(pct, text) {
  document.getElementById('loadingFill').style.width = pct + '%';
  if (text) document.getElementById('loadingText').textContent = text;
}

function initScene() {
  scene = new THREE.Scene();
  const stage = canvas.parentElement;
  const w = stage.clientWidth, h = stage.clientHeight;

  camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 100);
  camera.position.set(0, 0, 14);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  scene.add(new THREE.AmbientLight(0xffffff, 0.4));

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(5, 6, 7);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xc4ff2e, 0.3);
  rim.position.set(-6, 2, -3);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xaabbff, 0.5);
  fill.position.set(-3, 1, 5);
  scene.add(fill);

  const top = new THREE.DirectionalLight(0xffffff, 0.6);
  top.position.set(0, 8, 2);
  scene.add(top);

  // Platform disc
  const discGeo = new THREE.CylinderGeometry(3.2, 3.4, 0.18, 64);
  const discMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.6, roughness: 0.3 });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = -3.5;
  scene.add(disc);

  const ringGeo = new THREE.RingGeometry(3.2, 3.45, 64);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -3.41;
  scene.add(ring);

  loadPaddleModel();

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('dblclick', () => { autoRotate = true; });
  window.addEventListener('resize', onResize);
}

function loadPaddleModel() {
  setLoadingProgress(20, 'LOADING MODEL');
  const loader = new THREE.GLTFLoader();
  loader.load(
    'model/scene.gltf',
    (gltf) => {
      setLoadingProgress(85, 'PREPARING SCENE');
      paddleGroup = gltf.scene;

      paddleGroup.traverse(obj => {
        if (obj.isMesh) {
          const matName = obj.material && obj.material.name ? obj.material.name : '';
          if (matName.includes('Carbon')) faceMesh = obj;
          else if (matName.includes('Fish')) gripMesh = obj;
          else if (matName.includes('Plastic')) throatMesh = obj;

          if (obj.material) obj.material = obj.material.clone();
        }
      });

      // Auto-frame
      const box = new THREE.Box3().setFromObject(paddleGroup);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      paddleGroup.position.sub(center);
      const scale = 6 / size.y;
      paddleGroup.scale.setScalar(scale);
      paddleGroup.position.multiplyScalar(scale);
      paddleGroup.position.y += 0.6;

      scene.add(paddleGroup);

      updatePaddleColors();
      updatePaddleFace();

      setLoadingProgress(100, 'READY');
      setTimeout(() => {
        document.getElementById('loading').classList.add('hidden');
      }, 400);

      animate();
    },
    (xhr) => {
      if (xhr.lengthComputable) {
        const pct = 20 + (xhr.loaded / xhr.total) * 60;
        setLoadingProgress(pct, 'LOADING MODEL');
      }
    },
    (err) => {
      console.error('GLTF load error:', err);
      document.getElementById('loadingText').textContent = 'ERROR LOADING MODEL';
    }
  );
}

/* FACE TEXTURE */
function makeFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1280;
  const ctx = c.getContext('2d');

  if (state.uploadedTexture) {
    ctx.fillStyle = '#0a0a0a';
  } else {
    ctx.fillStyle = state.material === 'carbon' ? '#0a0a0a' : '#f0f0f0';
  }
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = state.material === 'carbon' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    const cx = c.width * 0.5 + Math.sin(i * 0.7) * 100;
    const cy = c.height * 0.55 + Math.cos(i * 0.9) * 120;
    const rx = 80 + i * 55;
    const ry = 100 + i * 60;
    for (let a = 0; a <= Math.PI * 2; a += 0.05) {
      const x = cx + Math.cos(a) * rx + Math.sin(a * 3) * 8;
      const y = cy + Math.sin(a) * ry + Math.cos(a * 3) * 10;
      a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawOverlays() {
    const lightTheme = !(state.material === 'carbon' || state.uploadedTexture);

    ctx.save();
    ctx.fillStyle = lightTheme ? '#1a1a1a' : '#ffffff';
    ctx.font = '900 130px Anton, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('360', c.width / 2, c.height * 0.82);
    ctx.restore();

    ctx.save();
    ctx.translate(c.width / 2, c.height * 0.91);
    ctx.fillStyle = lightTheme ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(-50, -22); ctx.lineTo(50, -22); ctx.lineTo(50, 8);
    ctx.quadraticCurveTo(50, 22, 0, 30);
    ctx.quadraticCurveTo(-50, 22, -50, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = lightTheme ? '#fff' : '#000';
    ctx.font = '900 12px Inter, Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('USA', 0, -10);
    ctx.font = '700 7px Inter, Arial, sans-serif';
    ctx.fillText('PICKLEBALL', 0, -1);
    ctx.fillText('APPROVED', 0, 6);
    ctx.fillStyle = '#c4ff2e';
    ctx.font = '900 6px Inter, Arial, sans-serif';
    ctx.fillText('★ PADDLE ★', 0, 17);
    ctx.restore();

    if (state.text && state.text.trim()) {
      ctx.save();
      ctx.fillStyle = lightTheme ? '#1a1a1a' : '#ffffff';
      ctx.font = '700 36px Inter, Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(state.text.toUpperCase(), c.width / 2, c.height * 0.08);
      ctx.restore();
    }

    if (faceMesh && faceMesh.material.map) {
      faceMesh.material.map.needsUpdate = true;
    }
  }

  if (state.uploadedTexture) {
    const img = new Image();
    img.onload = () => {
      ctx.save();
      const maxW = c.width * 0.78;
      const maxH = c.height * 0.62;
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2 - 60, dw, dh);
      ctx.restore();
      drawOverlays();
    };
    img.src = state.uploadedTexture;
  }
  drawOverlays();

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.flipY = false;
  tex.anisotropy = 16;
  return tex;
}

function updatePaddleColors() {
  if (throatMesh) {
    throatMesh.material.color = new THREE.Color(state.edgeColor);
    throatMesh.material.needsUpdate = true;
  }
  if (gripMesh) {
    gripMesh.material.color = new THREE.Color(state.gripColor);
    gripMesh.material.needsUpdate = true;
  }
}

function updatePaddleFace() {
  if (!faceMesh) return;
  const newTex = makeFaceTexture();
  faceMesh.material.map = newTex;
  faceMesh.material.color = new THREE.Color(0xffffff);
  faceMesh.material.needsUpdate = true;
  if (state.material === 'carbon') {
    faceMesh.material.roughness = 0.4;
    faceMesh.material.metalness = 0.3;
  } else {
    faceMesh.material.roughness = 0.55;
    faceMesh.material.metalness = 0.1;
  }
}

function updateSummary() {
  document.getElementById('sumMaterial').textContent = state.material === 'carbon' ? 'T700 Carbon Fiber' : 'Fiberglass';
  document.getElementById('sumDesign').textContent = state.uploadedName || 'No file uploaded';
  document.getElementById('sumColor').textContent = state.edgeColorName;
  document.getElementById('sumGripColor').textContent = state.gripColorName;
  document.getElementById('sumGrip').textContent = state.gripStyle.charAt(0) + state.gripStyle.slice(1).toLowerCase();
  document.getElementById('sumText').textContent = state.text || '360 | YOUR NAME | #00';
}

function onDown(e) { isDragging = true; autoRotate = false; lastX = e.clientX; lastY = e.clientY; lastInteractionTime = Date.now(); }
function onMove(e) {
  if (!isDragging) return;
  targetRotY += (e.clientX - lastX) * 0.01;
  targetRotX += (e.clientY - lastY) * 0.008;
  targetRotX = Math.max(-1.0, Math.min(1.0, targetRotX));
  lastX = e.clientX; lastY = e.clientY;
}
function onUp() { isDragging = false; lastInteractionTime = Date.now(); }

function snapToView(view) {
  autoRotate = false;
  if (view === 'front') { targetRotY = 0; targetRotX = 0; }
  else if (view === 'side') { targetRotY = Math.PI / 2; targetRotX = 0; }
  else if (view === 'back') { targetRotY = Math.PI; targetRotX = 0; }
  else if (view === 'top') { targetRotY = 0; targetRotX = -Math.PI / 2.2; }
}

function onResize() {
  const stage = canvas.parentElement;
  const w = stage.clientWidth, h = stage.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

function animate() {
  requestAnimationFrame(animate);
  if (!isDragging && Date.now() - lastInteractionTime > 4000) autoRotate = true;
  if (autoRotate) targetRotY += 0.005;
  currentRotY += (targetRotY - currentRotY) * 0.1;
  currentRotX += (targetRotX - currentRotX) * 0.1;
  if (paddleGroup) {
    paddleGroup.rotation.y = currentRotY;
    paddleGroup.rotation.x = currentRotX;
  }
  renderer.render(scene, camera);
}

window.addEventListener('load', () => {
  setLoadingProgress(10, 'INITIALIZING');
  setTimeout(initScene, 100);
  updateSummary();
});
