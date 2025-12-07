
import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

let targetsData = [];
let scene, camera, renderer, controls;
let targets = []; 
let hitboxes = []; 
let particles = [];
let isPlaying = false;
let isScoped = false;
const clock = new THREE.Clock();

let moveForward=false, moveBackward=false, moveLeft=false, moveRight=false;
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

const panicMsg = document.getElementById('panic-msg');
const killFlash = document.getElementById('kill-flash');

// --- STORAGE ---
function loadFromStorage() {
    const stored = localStorage.getItem('sniperToonClear');
    if (stored) targetsData = JSON.parse(stored);
    updateUI();
}
function saveToStorage() {
    localStorage.setItem('sniperToonClear', JSON.stringify(targetsData));
    updateUI();
}

// JSON download/upload
function downloadJSON() {
    const blob = new Blob([JSON.stringify(targetsData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sniperToonClear-save.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}
function handleJSONFile(files) {
    if (!files || !files[0]) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const data = JSON.parse(e.target.result);
            if (Array.isArray(data)) {
                targetsData = data;
            } else if (Array.isArray(data.targetsData)) {
                targetsData = data.targetsData;
            } else {
                alert('JSON inválido.');
                return;
            }
            saveToStorage();
        } catch (err) {
            console.error(err);
            alert('Erro ao ler JSON.');
        }
    };
    reader.readAsText(files[0]);
}

// Expor funções para o HTML
window.handleFiles = handleFiles;
window.addRandomBots = addRandomBots;
window.clearData = clearData;
window.startGame = startGame;
window.returnToMenu = returnToMenu;
window.downloadJSON = downloadJSON;
window.handleJSONFile = handleJSONFile;

// --- DATA ---
function handleFiles(files) {
    for (let i = 0; i < files.length; i++) addCharacter(files[i].name);
    saveToStorage();
}

function addRandomBots() {
    const names = [
        "Relatorio_Financeiro_Ana.pdf",
        "Processo_Joao_Silva.pdf",
        "Guia_Maria_Clara.pdf",
        "Lista_Pagamentos_2025.pdf",
        "Contrato_Pedro_Alves.pdf"
    ];
    for(let i=0; i<5; i++) addCharacter(names[Math.floor(Math.random()*names.length)]);
    saveToStorage();
}

function guessFemaleByName(name) {
    const clean = name.toLowerCase();
    // heurística simples, respeitando PDF/jpg no fim
    if (/(maria|clara|ana|juliana|luiza|isa|carla)/.test(clean)) return true;
    if (/(joao|pedro|carlos|rodrigo|paulo|bruno)/.test(clean)) return false;
    if (clean.match(/(a|e|ie)(\.pdf|\.jpg|\.jpeg)?$/i)) return true;
    return Math.random() > 0.5;
}

function addCharacter(name) {
    const isFemale = guessFemaleByName(name);
    targetsData.push({
        name,
        id: Date.now() + Math.random(),
        status: 'alive',
        isFemale,
        shirtColor: Math.random() * 0xffffff,
        pantsColor: Math.random() * 0x555555,
        skinColor: 0xffe0c0,
        speed: 0.05 + Math.random() * 0.05,
        lane: (Math.random()-0.5) * 35
    });
}

function clearData() {
    targetsData = [];
    saveToStorage();
}

function updateUI() {
    const active = targetsData.filter(t => t.status === 'alive');
    document.getElementById('list-count').innerText = active.length;
    document.getElementById('hud-counter').innerText = `ALVOS: ${active.length}`;
    document.getElementById('play-btn').disabled = active.length === 0;
    const list = document.getElementById('target-list');
    list.innerHTML = '';
    if (active.length === 0) {
        const div = document.createElement('div');
        div.className = 'text-center text-white mt-10 italic';
        div.textContent = 'Adicione personagens...';
        list.appendChild(div);
        return;
    }
    active.forEach(t => {
        const d = document.createElement('div');
        d.className = 'file-item'; 
        d.innerHTML = `<span class="${t.isFemale ? 'text-pink-400' : 'text-blue-400'} mr-2 text-lg">●</span> ${t.name}`;
        list.appendChild(d);
    });
}

// --- 3D SCENE ---
function init3D() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); 
    // Quase sem névoa: só bem distante
    scene.fog = new THREE.Fog(0x87CEEB, 800, 2500);

    camera = new THREE.PerspectiveCamera(55, window.innerWidth/window.innerHeight, 0.1, 3000);
    camera.position.set(0, 40, 90); 
    camera.lookAt(0, 5, -50);

    renderer = new THREE.WebGLRenderer({antialias:true});
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    const amb = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(amb);

    const sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(150, 250, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096,4096);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 1000;
    scene.add(sun);

    controls = new PointerLockControls(camera, document.body);

    document.addEventListener('keydown', (e) => {
        switch (e.code) {
            case 'KeyW': moveForward = true; break;
            case 'KeyA': moveLeft = true; break;
            case 'KeyS': moveBackward = true; break;
            case 'KeyD': moveRight = true; break;
        }
    });
    document.addEventListener('keyup', (e) => {
        switch (e.code) {
            case 'KeyW': moveForward = false; break;
            case 'KeyA': moveLeft = false; break;
            case 'KeyS': moveBackward = false; break;
            case 'KeyD': moveRight = false; break;
        }
    });

    document.addEventListener('mousedown', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        if (!controls.isLocked) {
            if (isPlaying) controls.lock();
            return;
        }
        if (e.button === 0) shoot();
        else if (e.button === 2) toggleScope();
    });

    document.addEventListener('wheel', (e) => {
        if (!isPlaying) return;
        if (isScoped) {
            camera.fov = Math.max(3, Math.min(55, camera.fov + (e.deltaY>0?4:-4)));
            camera.updateProjectionMatrix();
        }
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth/window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

function toggleScope() {
    if(!isPlaying) return;
    isScoped = !isScoped;
    const ov = document.getElementById('scope-overlay');
    if(isScoped) { camera.fov = 8; ov.style.display = 'block'; }
    else { camera.fov = 55; ov.style.display = 'none'; }
    camera.updateProjectionMatrix();
}

function startGame() { 
    isPlaying = true;
    document.getElementById('ui-layer').style.display = 'none';
    document.getElementById('game-hud').style.display = 'block';
    document.getElementById('controls-hint').style.display = 'block';
    generateWorld(); 
    controls.lock(); 
}

function returnToMenu() {
    isPlaying = false;
    document.getElementById('ui-layer').style.display = 'flex';
    document.getElementById('game-hud').style.display = 'none';
    document.getElementById('controls-hint').style.display = 'none';
    document.getElementById('scope-overlay').style.display = 'none';
    controls.unlock();
    camera.fov = 55;
    camera.updateProjectionMatrix();
}

// --- WORLD ---
function generateWorld() {
    // remove previous renderer DOM if exists
    // (but we keep the same renderer; just clear scene)
    while(scene.children.length>0) scene.remove(scene.children[0]);
    hitboxes = []; targets = []; particles = [];

    const amb = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(amb);
    const sun = new THREE.DirectionalLight(0xffffff, 1.3); 
    sun.position.set(150,250,120); 
    sun.castShadow=true; 
    sun.shadow.mapSize.set(4096,4096);
    scene.add(sun);

    const roadW = 50;
    const road = new THREE.Mesh(
        new THREE.PlaneGeometry(roadW, 2200),
        new THREE.MeshStandardMaterial({color:0x3a3a3a, roughness:0.9})
    );
    road.rotation.x = -Math.PI/2; 
    road.receiveShadow = true; 
    scene.add(road);

    const midLine = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2200),
        new THREE.MeshBasicMaterial({color:0xf8f8f0})
    );
    midLine.rotation.x = -Math.PI/2;
    midLine.position.y = 0.02;
    scene.add(midLine);

    const swW = 15;
    const swMat = new THREE.MeshStandardMaterial({color: 0xb8b8b8, roughness: 0.7});
    const swL = new THREE.Mesh(new THREE.PlaneGeometry(swW, 2200), swMat);
    swL.rotation.x = -Math.PI/2; swL.position.set(-roadW/2 - swW/2, 0.03, 0); swL.receiveShadow=true; scene.add(swL);
    const swR = new THREE.Mesh(new THREE.PlaneGeometry(swW, 2200), swMat);
    swR.rotation.x = -Math.PI/2; swR.position.set(roadW/2 + swW/2, 0.03, 0); swR.receiveShadow=true; scene.add(swR);

    for(let z=-1000; z<1000; z+=70) {
        createBuilding(-roadW/2 - swW - 30, z);
        createBuilding(roadW/2 + swW + 30, z);
        if (z % 140 === 0) {
            createLamp(-roadW/2 - 2, z);
            createLamp(roadW/2 + 2, z);
        }
    }

    spawnCharacters();
}

function createBuilding(x, z) {
    const h = 40 + Math.random()*70;
    const colors = [0xe3e3e3, 0xd0e4ff, 0xfff0d0, 0xf5d0ff];
    const mat = new THREE.MeshStandardMaterial({color: colors[Math.floor(Math.random()*colors.length)], roughness:0.8});
    const b = new THREE.Mesh(new THREE.BoxGeometry(50, h, 35), mat);
    b.position.set(x, h/2, z); 
    b.castShadow=true; 
    b.receiveShadow=true; 
    scene.add(b);

    for(let i=0; i<3; i++) {
        for(let j=0; j<h/12; j++) {
            if(Math.random()>0.35) {
                const win = new THREE.Mesh(
                    new THREE.PlaneGeometry(5, 7),
                    new THREE.MeshBasicMaterial({color: 0x335577})
                );
                win.position.set(x + (x<0?26:-26), 8+j*11, z-10+i*12);
                win.rotation.y = x<0?Math.PI/2:-Math.PI/2;
                scene.add(win);
            }
        }
    }
}

function createLamp(x, z) {
    const h = 15;
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, h),
        new THREE.MeshStandardMaterial({color:0x222222})
    );
    pole.position.set(x, h/2, z); 
    pole.castShadow=true; 
    scene.add(pole);
    const head = new THREE.Mesh(
        new THREE.BoxGeometry(2.5,1,1.5),
        new THREE.MeshStandardMaterial({color:0x222222})
    );
    head.position.set(x > 0 ? x-1 : x+1, h, z);
    scene.add(head);
}

// --- CHARACTERS ---
function spawnCharacters() {
    const active = targetsData.filter(t => t.status === 'alive');
    active.forEach(data => {
        const group = new THREE.Group();
        const s = 1.8;

        const skin = new THREE.MeshStandardMaterial({color: data.skinColor});
        const shirt = new THREE.MeshStandardMaterial({color: data.shirtColor});
        const pants = new THREE.MeshStandardMaterial({color: data.pantsColor});
        const black = new THREE.MeshBasicMaterial({color: 0x000000});
        const white = new THREE.MeshBasicMaterial({color: 0xffffff});

        // Head
        const headGeo = new THREE.SphereGeometry(0.5*s, 24, 24);
        const head = new THREE.Mesh(headGeo, skin);
        head.position.y = 3.0*s; 
        head.castShadow=true; 
        group.add(head);

        // Eyes
        const eyeGeo = new THREE.SphereGeometry(0.12*s, 16, 16);
        const lEye = new THREE.Mesh(eyeGeo, white);
        lEye.position.set(-0.16*s, 3.12*s, 0.38*s); group.add(lEye);
        const lPupil = new THREE.Mesh(new THREE.SphereGeometry(0.05*s), black);
        lPupil.position.set(-0.16*s, 3.15*s, 0.48*s); group.add(lPupil);

        const rEye = new THREE.Mesh(eyeGeo, white);
        rEye.position.set(0.16*s, 3.12*s, 0.38*s); group.add(rEye);
        const rPupil = new THREE.Mesh(new THREE.SphereGeometry(0.05*s), black);
        rPupil.position.set(0.16*s, 3.15*s, 0.48*s); group.add(rPupil);

        // Simple nose
        const nose = new THREE.Mesh(
            new THREE.ConeGeometry(0.07*s, 0.25*s, 8),
            skin
        );
        nose.position.set(0, 3.0*s, 0.52*s);
        nose.rotation.x = Math.PI/2;
        group.add(nose);

        // Body
        const bodyGeo = new THREE.CapsuleGeometry(0.45*s, 0.9*s, 8, 16);
        const body = new THREE.Mesh(bodyGeo, shirt);
        body.position.y = 2.1*s; 
        body.castShadow=true; 
        group.add(body);

        // Arms
        const armGeo = new THREE.CapsuleGeometry(0.12*s, 0.55*s, 4, 8);
        const lArm = new THREE.Mesh(armGeo, skin);
        lArm.position.set(-0.65*s, 2.3*s, 0); 
        group.add(lArm);
        const rArm = new THREE.Mesh(armGeo, skin);
        rArm.position.set(0.65*s, 2.3*s, 0); 
        group.add(rArm);

        // Legs
        const legGeo = new THREE.CapsuleGeometry(0.16*s, 0.7*s, 4, 8);
        const lLeg = new THREE.Mesh(legGeo, pants);
        lLeg.position.set(-0.25*s, 1.1*s, 0); 
        group.add(lLeg);
        const rLeg = new THREE.Mesh(legGeo, pants);
        rLeg.position.set(0.25*s, 1.1*s, 0); 
        group.add(rLeg);

        // Shoes
        const shoeGeo = new THREE.BoxGeometry(0.35*s, 0.22*s, 0.6*s);
        const lShoe = new THREE.Mesh(shoeGeo, black);
        lShoe.position.set(0, -0.55*s, 0.1*s); 
        lLeg.add(lShoe);
        const rShoe = new THREE.Mesh(shoeGeo, black);
        rShoe.position.set(0, -0.55*s, 0.1*s); 
        rLeg.add(rShoe);

        // Hitbox
        const hitGeo = new THREE.BoxGeometry(4, 7, 4); 
        const hitMat = new THREE.MeshBasicMaterial({visible: false});
        const hitbox = new THREE.Mesh(hitGeo, hitMat);
        hitbox.position.y = 3.5;
        hitbox.userData = { isHitbox: true, parentGroup: group, dataId: data.id };
        group.add(hitbox);
        hitboxes.push(hitbox);

        // Label with PDF name
        const cvs = document.createElement('canvas'); 
        cvs.width = 1024; cvs.height = 128; 
        const ctx = cvs.getContext('2d');
        ctx.font='bold 40px Arial'; 
        ctx.fillStyle='#ffff00'; 
        ctx.textAlign='center'; 
        ctx.shadowColor="black"; 
        ctx.shadowBlur=6; 
        ctx.lineWidth=4; 
        ctx.strokeText(data.name, 512, 90); 
        ctx.fillText(data.name, 512, 90);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({
            map:new THREE.CanvasTexture(cvs), 
            transparent:true, 
            depthTest:false
        }));
        spr.scale.set(14, 1.8, 1); 
        spr.position.y = 5.0*s; 
        spr.renderOrder=999;
        group.add(spr);

        group.position.set(data.lane, 0, (Math.random()-0.5)*400);

        group.userData = { 
            speed: data.speed * 35, 
            dir: Math.random()>0.5?1:-1,
            parts: { lLeg, rLeg, lArm, rArm, head, body },
            phase: Math.random() * 10,
            panic: 0
        };

        scene.add(group);
        targets.push(group);
    });
}

// SHOOT
function shoot() {
    camera.rotation.x += 0.02;
    setTimeout(() => { camera.rotation.x -= 0.02; }, 80);

    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(0,0), camera);
    const hits = ray.intersectObjects(hitboxes);

    if(hits.length > 0) {
        const hitObj = hits[0].object;
        kill(hitObj.userData.parentGroup, hitObj.userData.dataId);
    }
}

function kill(group, id) {
    killFlash.style.display = 'block';
    setTimeout(() => { killFlash.style.display='none'; }, 80);

    const idx = targetsData.findIndex(t => t.id === id);
    if(idx > -1) { targetsData[idx].status = 'dead'; saveToStorage(); }

    triggerPanic(group.position);

    const count = 200;
    for(let i=0; i<count; i++) {
        const isBone = Math.random() > 0.8;
        const color = isBone ? 0xeeeeee : 0xaa0000;
        const size = isBone ? 0.3 : 0.4;
        const geo = new THREE.BoxGeometry(size, size, size);
        const mat = new THREE.MeshBasicMaterial({color: color});
        const p = new THREE.Mesh(geo, mat);
        p.position.copy(group.position);
        p.position.y += 2 + (Math.random()-0.5);
        const vel = new THREE.Vector3(
            (Math.random()-0.5)*4, 
            Math.random()*5+2, 
            (Math.random()-0.5)*4
        );
        scene.add(p);
        particles.push({mesh: p, vel: vel, life: 3.0});
    }

    scene.remove(group);
    const hbIdx = hitboxes.findIndex(h => h.userData.dataId === id);
    if(hbIdx > -1) hitboxes.splice(hbIdx, 1);
    const tIdx = targets.indexOf(group);
    if(tIdx > -1) targets.splice(tIdx, 1);
}

function triggerPanic(explosionPos) {
    panicMsg.style.display = 'block';
    setTimeout(() => { panicMsg.style.display = 'none'; }, 5000);

    targets.forEach(t => {
        const dist = t.position.distanceTo(explosionPos);
        if(dist < 80) {
            // 5 minutos de pânico ~ 300 segundos
            t.userData.panic = 300.0;
            const fleeDir = t.position.clone().sub(explosionPos).normalize();
            t.userData.dir = fleeDir.z > 0 ? 1 : -1;
        }
    });
}

// LOOP
function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();

    if(isPlaying && controls.isLocked) {
        const time = clock.getElapsedTime();

        velocity.x -= velocity.x * 10.0 * dt;
        velocity.z -= velocity.z * 10.0 * dt;
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();
        if (moveForward || moveBackward) velocity.z -= direction.z * 220.0 * dt;
        if (moveLeft || moveRight) velocity.x -= direction.x * 220.0 * dt;
        controls.moveRight(-velocity.x * dt); 
        controls.moveForward(-velocity.z * dt);

        for(let i=particles.length-1; i>=0; i--) {
            const p = particles[i];
            p.vel.y -= 0.15;
            p.mesh.position.add(p.vel);
            p.mesh.rotation.x += 0.1;
            p.life -= dt;
            if(p.mesh.position.y < 0) { 
                p.mesh.position.y = 0; 
                p.vel.y *= -0.5; 
            }
            if(p.life <= 0) { 
                scene.remove(p.mesh); 
                particles.splice(i, 1); 
            }
        }

        targets.forEach(t => {
            const ud = t.userData;
            let speed = ud.speed;

            if(ud.panic > 0) {
                ud.panic -= dt;
                speed *= 4.0;
            }

            t.position.z += speed * dt * ud.dir;

            if(ud.dir > 0) t.rotation.y = 0; else t.rotation.y = Math.PI;

            if(t.position.z > 950) ud.dir = -1;
            if(t.position.z < -950) ud.dir = 1;

            const timeFactor = ud.panic > 0 ? 30 : 12;
            const T = time * timeFactor + ud.phase; 
            const amp = ud.panic > 0 ? 1.3 : 0.7;

            ud.parts.lLeg.rotation.x = Math.sin(T) * amp;
            ud.parts.rLeg.rotation.x = Math.sin(T + Math.PI) * amp;
            ud.parts.lArm.rotation.x = Math.sin(T + Math.PI) * amp * 0.8;
            ud.parts.rArm.rotation.x = Math.sin(T) * amp * 0.8;
        });
    }

    renderer.render(scene, camera);
}

// bootstrap
init3D();
loadFromStorage();
animate();
