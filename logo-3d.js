if (window.__vy3d) {
const THREE = await import('three');
const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0, 0, 13);

// warm studio reflections so the silver picks up the blush tones
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new RoomEnvironment();
envScene.traverse(o => { if (o.material && o.material.color) o.material.color.lerp(new THREE.Color('#f0d9cf'), .35); });
scene.environment = pmrem.fromScene(envScene, 0.04).texture;

// ---- monogram shape (traced from the logo; 476 x 404 units) ----
const S = 1/100, ox = 238, oy = 202;
const P = (x,y) => new THREE.Vector2((x-ox)*S, -(y-oy)*S);
const pts = [[2,0],[140,237],[188,237],[219,185],[284,186],[200,333],[239,402],[474,2],[395,0],[337,100]];
const shape = new THREE.Shape();
shape.moveTo(...P(...pts[0]).toArray());
for (let i=1;i<pts.length;i++) shape.lineTo(...P(...pts[i]).toArray());
shape.quadraticCurveTo(...P(331,131).toArray(), ...P(292,131).toArray());
for (const p of [[250,131],[252,123],[319,2],[255,0],[169,153],[84,0]]) shape.lineTo(...P(...p).toArray());
shape.closePath();

const geo = new THREE.ExtrudeGeometry(shape, { depth:.55, bevelEnabled:true, bevelThickness:.07, bevelSize:.045, bevelSegments:6, curveSegments:24 });
geo.center();

// hammered-foil normal map, generated (matches the textured silver in the logo shoot)
function foilNormal(size=512){
  const c = document.createElement('canvas'); c.width=c.height=size; const x=c.getContext('2d');
  const h = new Float32Array(size*size);
  for (let k=0;k<900;k++){ // random dents
    const cx=Math.random()*size, cy=Math.random()*size, r=4+Math.random()*16, a=(Math.random()-.5)*2;
    for (let j=-r;j<=r;j++) for (let i=-r;i<=r;i++){ const d=Math.hypot(i,j)/r; if(d>1) continue;
      const X=(((cx+i)|0)+size)%size, Y=(((cy+j)|0)+size)%size; h[Y*size+X]+=a*(1-d*d); }
  }
  const img=x.createImageData(size,size);
  for (let y=0;y<size;y++) for (let i=0;i<size;i++){
    const at=(a,b)=>h[((b+size)%size)*size+((a+size)%size)];
    const dx=at(i+1,y)-at(i-1,y), dy=at(i,y+1)-at(i,y-1);
    const n=new THREE.Vector3(-dx*.6,-dy*.6,1).normalize(), o=(y*size+i)*4;
    img.data[o]=(n.x*.5+.5)*255; img.data[o+1]=(n.y*.5+.5)*255; img.data[o+2]=(n.z*.5+.5)*255; img.data[o+3]=255;
  }
  x.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(.45,.45); return t;
}
const mat = new THREE.MeshPhysicalMaterial({
  color:'#d8d4d1', metalness:1, roughness:.3, clearcoat:.35, clearcoatRoughness:.25,
  normalMap: foilNormal(), normalScale: new THREE.Vector2(.42,.42), envMapIntensity:1.15
});
const mark = new THREE.Mesh(geo, mat);
const pivot = new THREE.Group(); pivot.add(mark); scene.add(pivot);

// a moving key light makes a sheen glide across the foil
const key = new THREE.PointLight('#fff4ee', 40, 30); key.position.set(-6, 4, 6); scene.add(key);
scene.add(new THREE.AmbientLight('#f3dcd2', .35));

function resize(){
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();
  // keep the mark framed at any aspect (mark is ~4.9 x 4.2 units)
  const need = Math.max(4.7, 5.5 / camera.aspect);
  camera.position.z = need / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
}
new ResizeObserver(resize).observe(stage); resize();

// interaction: tilt toward pointer, drag to spin with inertia
let tx=0, ty=0, spin=0, vel=0, dragging=false, lastX=0;
addEventListener('pointermove', e => {
  tx = (e.clientY/innerHeight - .5) * .35; ty = (e.clientX/innerWidth - .5) * .55;
  if (dragging){ vel = (e.clientX - lastX) * .012; spin += vel; lastX = e.clientX; }
});
stage.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; vel = 0; stage.setPointerCapture(e.pointerId); });
addEventListener('pointerup', () => dragging = false);
addEventListener('pointercancel', () => dragging = false);

// celebrate a signup: one full turn
let burst = 0; addEventListener('vy:joined', () => burst = Math.PI*2);

const clock = new THREE.Clock(); const t0 = performance.now();
const easeOut = t => 1 - Math.pow(1 - t, 4);
let visible = true;
new IntersectionObserver(([en]) => visible = en.isIntersecting).observe(stage);

renderer.setAnimationLoop(() => {
  if (!visible) return;
  const t = clock.getElapsedTime();
  const intro = easeOut(Math.min(1, (performance.now() - t0 - 300) / 2200));
  if (!dragging){ spin += vel; vel *= .94; spin *= .985; }          // inertia, then settle back to face front
  if (burst > .001){ const s = burst*.06; spin += s; burst -= s; }
  const introRot = (1 - Math.max(0,intro)) * -Math.PI * 1.25;
  pivot.rotation.y += ((ty + spin + introRot + Math.sin(t*.5)*.12) - pivot.rotation.y) * .08;
  pivot.rotation.x += ((tx + Math.sin(t*.7)*.05) - pivot.rotation.x) * .08;
  pivot.position.y = Math.sin(t*1.1)*.12 + (1 - Math.max(0,intro)) * -1.2;
  const sc = .82 + .18*Math.max(0,intro); pivot.scale.setScalar(sc);
  key.position.x = Math.sin(t*.45) * 7; key.position.y = 3 + Math.cos(t*.3) * 2;
  renderer.render(scene, camera);
  window.__vyRendered = true;
});
}
