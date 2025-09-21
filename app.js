// OrbitControls 수동 구현
class OrbitControls {
    constructor(camera, domElement) {
        this.camera = camera;
        this.domElement = domElement;
        this.enabled = true;
        this.enableDamping = true;
        this.dampingFactor = 0.05;

        this.spherical = {
            radius: 5,
            theta: 0,
            phi: Math.PI / 2
        };

        this.isMouseDown = false;
        this.mouseStart = { x: 0, y: 0 };

        this.init();
    }

    init() {
        this.domElement.addEventListener('mousedown', this.onMouseDown.bind(this));
        this.domElement.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.domElement.addEventListener('mouseup', this.onMouseUp.bind(this));
        this.domElement.addEventListener('wheel', this.onWheel.bind(this));
    }

    onMouseDown(event) {
        if (!this.enabled) return;
        this.isMouseDown = true;
        this.mouseStart.x = event.clientX;
        this.mouseStart.y = event.clientY;
    }

    onMouseMove(event) {
        if (!this.enabled || !this.isMouseDown) return;

        const deltaX = event.clientX - this.mouseStart.x;
        const deltaY = event.clientY - this.mouseStart.y;

        this.spherical.theta -= deltaX * 0.01;
        this.spherical.phi += deltaY * 0.01;
        this.spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.spherical.phi));

        this.mouseStart.x = event.clientX;
        this.mouseStart.y = event.clientY;
    }

    onMouseUp() {
        this.isMouseDown = false;
    }

    onWheel(event) {
        if (!this.enabled) return;
        this.spherical.radius += event.deltaY * 0.01;
        this.spherical.radius = Math.max(2, Math.min(10, this.spherical.radius));
    }

    update() {
        const x = this.spherical.radius * Math.sin(this.spherical.phi) * Math.cos(this.spherical.theta);
        const y = this.spherical.radius * Math.cos(this.spherical.phi);
        const z = this.spherical.radius * Math.sin(this.spherical.phi) * Math.sin(this.spherical.theta);

        this.camera.position.set(x, y, z);
        this.camera.lookAt(0, 0, 0);
    }

    reset() {
        this.spherical.radius = 5;
        this.spherical.theta = 0;
        this.spherical.phi = Math.PI / 2;
    }

    zoom(factor) {
        this.spherical.radius = Math.max(2, Math.min(10, this.spherical.radius * factor));
    }
}

// DragControls 구현
class DragControls {
    constructor(objects, camera, domElement) {
        this.objects = objects;
        this.camera = camera;
        this.domElement = domElement;
        this.enabled = true;
        this.isDragging = false;
        this.selectedObject = null;
        this.startPosition = new THREE.Vector2();
        this.previousPosition = new THREE.Vector2();

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.init();
    }

    init() {
        this.domElement.addEventListener('mousedown', this.onMouseDown.bind(this));
        this.domElement.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.domElement.addEventListener('mouseup', this.onMouseUp.bind(this));
    }

    getObjectAt(mouseX, mouseY) {
        this.mouse.x = mouseX;
        this.mouse.y = mouseY;
        this.raycaster.setFromCamera(this.mouse, this.camera);

        // 텍스트와 이미지를 Z값 순서대로 검사
        const objectsToCheck = [];

        if (textMesh) {
            objectsToCheck.push({ obj: textMesh, type: 'text', z: textMesh.position.z });
        }
        if (imageFrame && currentTexture) {
            objectsToCheck.push({ obj: imageFrame, type: 'image', z: imageFrame.position.z });
        }

        // Z값이 높은(앞에 있는) 순서대로 정렬
        objectsToCheck.sort((a, b) => b.z - a.z);

        // 앞에서부터 순서대로 검사
        for (let item of objectsToCheck) {
            const intersects = this.raycaster.intersectObject(item.obj, false);
            if (intersects.length > 0) {
                return { object: item.obj, type: item.type };
            }
        }

        return null;
    }

    onMouseDown(event) {
        if (!this.enabled || event.button !== 0) return;

        const mouseX = (event.clientX / window.innerWidth) * 2 - 1;
        const mouseY = -(event.clientY / window.innerHeight) * 2 + 1;

        const result = this.getObjectAt(mouseX, mouseY);

        if (result) {
            this.selectedObject = result.object;
            this.isDragging = true;

            this.startPosition.set(event.clientX, event.clientY);
            this.previousPosition.set(event.clientX, event.clientY);

            // 선택된 객체를 맨 앞으로 이동
            if (this.selectedObject === textMesh) {
                this.selectedObject.position.z = 0.12;
                if(imageFrame) imageFrame.position.z = 0.11;
            } else if (this.selectedObject === imageFrame) {
                this.selectedObject.position.z = 0.12;
                if(textMesh) textMesh.position.z = 0.11;
            }

            // 커서 설정
            if (result.type === 'text') {
                this.domElement.className = 'text-cursor-grabbing';
            } else if (result.type === 'image') {
                this.domElement.className = 'image-cursor-grabbing';
            }

            if (this.dragstart) this.dragstart({ object: this.selectedObject });

            event.preventDefault();
            event.stopPropagation();
        }
    }

    onMouseMove(event) {
        const mouseX = (event.clientX / window.innerWidth) * 2 - 1;
        const mouseY = -(event.clientY / window.innerHeight) * 2 + 1;

        if (!this.enabled) return;

        // 드래그 중이 아닐 때 커서 설정
        if (!this.isDragging) {
            const result = this.getObjectAt(mouseX, mouseY);

            if (result && result.type === 'text') {
                this.domElement.className = 'text-cursor';
            } else if (result && result.type === 'image') {
                this.domElement.className = 'image-cursor';
            } else {
                this.domElement.className = '';
            }
            return;
        }

        // 드래그 중일 때
        if (this.selectedObject) {
            const deltaX = event.clientX - this.previousPosition.x;
            const deltaY = event.clientY - this.previousPosition.y;

            const factor = 0.005;
            const newX = this.selectedObject.position.x + deltaX * factor;
            const newY = this.selectedObject.position.y - deltaY * factor;

            // 경계 제한
            const shape = document.getElementById('shape-select').value;
            if (shape === 'box') {
                this.selectedObject.position.x = Math.max(-1.2, Math.min(1.2, newX));
                this.selectedObject.position.y = Math.max(-1.2, Math.min(1.2, newY));
            } else {
                const distance = Math.sqrt(newX ** 2 + newY ** 2);
                if (distance > 1.0) {
                    const scale = 1.0 / distance;
                    this.selectedObject.position.x = newX * scale;
                    this.selectedObject.position.y = newY * scale;
                } else {
                    this.selectedObject.position.x = newX;
                    this.selectedObject.position.y = newY;
                }
            }

            this.previousPosition.set(event.clientX, event.clientY);

            if (this.drag) this.drag({ object: this.selectedObject });

            event.preventDefault();
            event.stopPropagation();
        }
    }

    onMouseUp(event) {
        if (this.isDragging && this.selectedObject) {
            this.domElement.className = '';
            if (this.dragend) this.dragend({ object: this.selectedObject });
        }

        this.isDragging = false;
        this.selectedObject = null;

        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
    }

    addEventListener(type, listener) {
        this[type] = listener;
    }

    dispose() {
        this.domElement.removeEventListener('mousedown', this.onMouseDown.bind(this));
        this.domElement.removeEventListener('mousemove', this.onMouseMove.bind(this));
        this.domElement.removeEventListener('mouseup', this.onMouseUp.bind(this));
        this.domElement.className = '';
    }
}

// Three.js 씬 설정
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const canvasContainer = document.getElementById('canvas-container');
canvasContainer.appendChild(renderer.domElement);

camera.position.set(0, 0, 5);
camera.lookAt(0, 0, 0);

// 조명 추가
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(5, 5, 5);
directionalLight.castShadow = true;
scene.add(directionalLight);

// OrbitControls 초기화
const controls = new OrbitControls(camera, renderer.domElement);

// 전역 변수
let keychainModel;
let imageFrame;
let textMesh;
let dragControls;
let currentTexture = null;

// 폰트 관련 변수
const fontLoader = new THREE.FontLoader();
let loadedFonts = {};
const FONT_URLS = {
    nanum: './assets/fonts/NanumSquare_Bold_Regular.json',
    noto: './assets/fonts/Noto_Sans_KR_Regular.json'
};
let fontsLoaded = false;

// 폰트 로딩 함수
function loadFonts() {
    let fontsToLoad = Object.keys(FONT_URLS).length;
    let loadedCount = 0;

    for (const key in FONT_URLS) {
        fontLoader.load(
            FONT_URLS[key],
            function (font) {
                loadedFonts[key] = font;
                loadedCount++;
                console.log(`폰트 로드 완료: ${key} (${loadedCount}/${fontsToLoad})`);

                if (loadedCount === fontsToLoad) {
                    fontsLoaded = true;
                    console.log('모든 폰트 로딩 완료');
                }
            },
            undefined,
            function (error) {
                console.warn(`폰트 로드 실패: ${key} - 계속 진행합니다`, error);
                loadedCount++;

                if (loadedCount === fontsToLoad) {
                    fontsLoaded = true;
                    console.log('폰트 로딩 완료 (일부 실패 포함)');
                }
            }
        );
    }

    // 5초 후에도 폰트가 로드되지 않으면 강제로 완료 처리
    setTimeout(() => {
        if (!fontsLoaded) {
            console.warn('폰트 로딩 타임아웃 - Canvas 텍스트만 사용');
            fontsLoaded = true;
        }
    }, 5000);
}

// 키체인 생성 함수
function createKeychain(shape) {
    console.log(`키체인 생성 시작: ${shape}`);

    // 기존 모델 제거
    if (keychainModel) {
        scene.remove(keychainModel);
        console.log('기존 키체인 제거');
    }

    const depth = 0.2;
    let geometry;

    if (shape === 'box') {
        geometry = new THREE.BoxGeometry(3, 3, depth);
        console.log('사각형 지오메트리 생성');
    } else {
        geometry = new THREE.CylinderGeometry(1.5, 1.5, depth, 32);
        geometry.rotateX(Math.PI / 2);
        console.log('원형 지오메트리 생성');
    }

    const color = document.getElementById('color-picker').value;
    const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        metalness: 0.3,
        roughness: 0.4
    });
    console.log(`재질 생성, 색상: ${color}`);

    keychainModel = new THREE.Mesh(geometry, material);
    keychainModel.castShadow = true;
    keychainModel.receiveShadow = true;

    keychainModel.rotation.y = Math.PI / 2;

    scene.add(keychainModel);
    console.log('키체인을 씬에 추가');

    createImageFrame(shape);

    if (document.getElementById('text-input').value) {
        updateText();
    }

    console.log('키체인 생성 완료');
}

// 이미지 프레임 생성 함수
function createImageFrame(shape) {
    if (imageFrame) {
        keychainModel.remove(imageFrame);
    }

    let frameGeometry;
    if (shape === 'box') {
        frameGeometry = new THREE.PlaneGeometry(2, 2);
    } else {
        frameGeometry = new THREE.CircleGeometry(1.2, 32);
    }

    const frameMaterial = new THREE.MeshStandardMaterial({
        map: currentTexture,
        transparent: true,
        opacity: currentTexture ? 1 : 0,
        side: THREE.DoubleSide
    });

    imageFrame = new THREE.Mesh(frameGeometry, frameMaterial);
    imageFrame.position.z = 0.11;

    const imageSize = parseFloat(document.getElementById('image-size-input').value);
    imageFrame.scale.set(imageSize, imageSize, 1);

    keychainModel.add(imageFrame);
}

// 이미지 크기 업데이트 함수
function updateImageSize() {
    if (imageFrame) {
        const imageSize = parseFloat(document.getElementById('image-size-input').value);
        imageFrame.scale.set(imageSize, imageSize, 1);
    }
}

// 텍스트 업데이트 함수
function updateText() {
    if (textMesh) {
        keychainModel.remove(textMesh);
        textMesh = null;
        if (dragControls) {
            dragControls.dispose();
            dragControls = null;
        }
    }

    const textValue = document.getElementById('text-input').value;
    if (!textValue) return;

    const size = parseFloat(document.getElementById('size-input').value);
    const fontSelect = document.getElementById('font-select').value;
    const textColor = document.getElementById('text-color-picker').value;

    console.log(`텍스트 업데이트: "${textValue}", 폰트: ${fontSelect}, 3D 폰트 사용 가능: ${fontsLoaded && loadedFonts[fontSelect]}`);

    // 3D 폰트 사용 가능한 경우 (Arial 제외)
    if (fontsLoaded && loadedFonts[fontSelect] && fontSelect !== 'Arial') {
        createTextWithThreeJSFont(textValue, size, textColor, fontSelect);
    } else {
        createTextWithCanvas(textValue, size, textColor, fontSelect);
    }

    setupTextDragControls();
}

// 3D 폰트로 텍스트 생성
function createTextWithThreeJSFont(textValue, size, textColor, fontKey) {
    const font = loadedFonts[fontKey];

    const textGeometry = new THREE.TextGeometry(textValue, {
        font: font,
        size: size * 0.5,
        height: 0.02,
        curveSegments: 12,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.005,
        bevelOffset: 0,
        bevelSegments: 5
    });

    textGeometry.computeBoundingBox();
    const centerOffsetX = -0.5 * (textGeometry.boundingBox.max.x - textGeometry.boundingBox.min.x);
    const centerOffsetY = -0.5 * (textGeometry.boundingBox.max.y - textGeometry.boundingBox.min.y);
    textGeometry.translate(centerOffsetX, centerOffsetY, 0);

    const textMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(textColor),
        metalness: 0.1,
        roughness: 0.8
    });

    textMesh = new THREE.Mesh(textGeometry, textMaterial);
    textMesh.position.z = 0.12;
    textMesh.castShadow = true;
    keychainModel.add(textMesh);
}

// Canvas로 텍스트 생성
function createTextWithCanvas(textValue, size, textColor, fontName) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = 256;

    context.clearRect(0, 0, canvas.width, canvas.height);

    let actualFont;
    switch(fontName) {
        case 'nanum':
            actualFont = 'NanumSquare, Arial';
            break;
        case 'noto':
            actualFont = 'Noto Sans KR, Arial';
            break;
        default:
            actualFont = fontName;
    }

    context.fillStyle = textColor;
    context.font = `bold 48px ${actualFont}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    context.strokeStyle = textColor === '#ffffff' ? '#000000' : '#ffffff';
    context.lineWidth = 4;
    context.strokeText(textValue, canvas.width / 2, canvas.height / 2);
    context.fillText(textValue, canvas.width / 2, canvas.height / 2);

    const textTexture = new THREE.CanvasTexture(canvas);

    const textGeometry = new THREE.PlaneGeometry(size * 4, size * 2);
    const textMaterial = new THREE.MeshBasicMaterial({
        map: textTexture,
        transparent: true,
        alphaTest: 0.1,
        side: THREE.DoubleSide
    });

    textMesh = new THREE.Mesh(textGeometry, textMaterial);
    textMesh.position.z = 0.12;
    keychainModel.add(textMesh);
}

// 텍스트와 이미지 드래그 컨트롤 설정 함수
function setupTextDragControls() {
    if (dragControls) {
        dragControls.dispose();
        dragControls = null;
    }

    const dragObjects = [];

    if (textMesh) {
        dragObjects.push(textMesh);
    }

    if (imageFrame && currentTexture) {
        dragObjects.push(imageFrame);
    }

    if (dragObjects.length === 0) return;

    dragControls = new DragControls(dragObjects, camera, renderer.domElement);

    // setupTextDragControls() 함수 내부
    dragControls.addEventListener('dragstart', function(event) {
        controls.enabled = false;
        // 텍스트와 이미지의 z좌표를 고정
        if (textMesh) textMesh.position.z = 0.12;
        if (imageFrame) imageFrame.position.z = 0.11;
    });

    dragControls.addEventListener('drag', function(event) {
        // 드래그 처리
    });

    dragControls.addEventListener('dragend', function(event) {
        controls.enabled = true;
    });
}

// 이미지/텍스트 제거 함수들
function removeImage() {
    if (imageFrame) {
        keychainModel.remove(imageFrame);
        imageFrame = null;
        currentTexture = null;
        document.getElementById('image-upload').value = '';
        document.getElementById('image-status').textContent = '이미지를 선택하세요';
        document.getElementById('image-status').style.color = '#666';
        setupTextDragControls();
    }
}

function removeText() {
    if (textMesh) {
        keychainModel.remove(textMesh);
        textMesh = null;
        document.getElementById('text-input').value = '';
        setupTextDragControls();
    }
}

// 초기 설정 및 키체인 생성
function initializeApp() {
    createKeychain('box');
    console.log('키체인 생성 완료');

    loadFonts();
    console.log('폰트 로딩 시작');
}

// 이벤트 리스너들
document.getElementById('shape-select').addEventListener('change', (e) => {
    createKeychain(e.target.value);
});

document.getElementById('image-upload').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const statusDiv = document.getElementById('image-status');

    if (file) {
        statusDiv.textContent = '이미지 로딩 중...';

        const reader = new FileReader();
        reader.onload = (event) => {
            const textureLoader = new THREE.TextureLoader();
            textureLoader.load(
                event.target.result,
                function(texture) {
                    currentTexture = texture;

                    if (imageFrame) {
                        imageFrame.material.map = texture;
                        imageFrame.material.opacity = 1;
                        imageFrame.material.needsUpdate = true;

                        updateImageSize();
                        setupTextDragControls();
                    }

                    statusDiv.textContent = '이미지 업로드 완료!';
                    statusDiv.style.color = '#4CAF50';
                },
                function(progress) {
                    // 로딩 진행상황
                },
                function(error) {
                    console.error('이미지 로드 에러:', error);
                    statusDiv.textContent = '이미지 로드 실패';
                    statusDiv.style.color = '#f44336';
                }
            );
        };
        reader.readAsDataURL(file);
    } else {
        statusDiv.textContent = '이미지를 선택하세요';
        statusDiv.style.color = '#666';
    }
});

document.getElementById('color-picker').addEventListener('input', (e) => {
    if (keychainModel) {
        keychainModel.material.color.setHex(e.target.value.replace('#', '0x'));
    }
});

document.getElementById('text-input').addEventListener('input', updateText);
document.getElementById('text-color-picker').addEventListener('input', updateText);
document.getElementById('font-select').addEventListener('change', updateText);

document.getElementById('size-input').addEventListener('input', (e) => {
    document.getElementById('size-value').textContent = e.target.value;
    updateText();
});

const imageSizeInput = document.getElementById('image-size-input');
const imageSizeValue = document.getElementById('image-size-value');

imageSizeInput.addEventListener('input', (e) => {
    imageSizeValue.textContent = e.target.value;
    updateImageSize();
});

// ... (기존 코드 상단 부분은 동일)

// UX 버튼 이벤트 리스너
const frontViewButton = document.getElementById('front-view-button');
if (frontViewButton) {
    frontViewButton.addEventListener('click', () => {
        controls.reset();
    });
}

const zoomInButton = document.getElementById('zoom-in-button');
if (zoomInButton) {
    zoomInButton.addEventListener('click', () => {
        controls.zoom(0.9);
    });
}

const zoomOutButton = document.getElementById('zoom-out-button');
if (zoomOutButton) {
    zoomOutButton.addEventListener('click', () => {
        controls.zoom(1.1);
    });
}

const removeImageButton = document.getElementById('remove-image-button');
if (removeImageButton) {
    removeImageButton.addEventListener('click', removeImage);
}

const removeTextButton = document.getElementById('remove-text-button');
if (removeTextButton) {
    removeTextButton.addEventListener('click', removeText);
}

// 이 부분의 버튼은 텍스트가 항상 이미지 위에 오도록 고정하기 때문에 기능적으로는 더 이상 필요 없습니다.
// 아래와 같이 null 체크를 통해 오류를 방지할 수 있습니다.
const imageToFrontButton = document.getElementById('image-to-front-button');
if (imageToFrontButton) {
    imageToFrontButton.addEventListener('click', () => {
        if (imageFrame) {
            imageFrame.position.z = 0.12;
            if (textMesh) textMesh.position.z = 0.11;
        }
    });
}

const textToFrontButton = document.getElementById('text-to-front-button');
if (textToFrontButton) {
    textToFrontButton.addEventListener('click', () => {
        if (textMesh) {
            textMesh.position.z = 0.12;
            if (imageFrame) imageFrame.position.z = 0.11;
        }
    });
}

// ... (기존 코드 하단 부분은 동일)
// 앱 초기화
initializeApp();

// 애니메이션 루프
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
animate();

// 윈도우 리사이즈 처리
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});