// HTML要素の取得
const pointSizeSlider = document.getElementById('point-size');
const highlightRSlider = document.getElementById('highlight-r');
const highlightGSlider = document.getElementById('highlight-g');
const highlightBSlider = document.getElementById('highlight-b');
const colorCodeOutput = document.getElementById('color-code');
const uiPanel = document.querySelector('.ui-panel');
const plotContainer = document.getElementById('plot-container');
const colorPreviewBox = document.getElementById('color-preview-box');

// 値表示用の要素を取得
const pointSizeValueSpan = document.getElementById('point-size-value');
const highlightRValueSpan = document.getElementById('highlight-r-value');
const highlightGValueSpan = document.getElementById('highlight-g-value');
const highlightBValueSpan = document.getElementById('highlight-b-value');

let scene, camera, renderer, points, geometry, material;
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let initialPinchDistance = null;
let initialCameraZ;
let debounceTimeout;

// DOMの読み込みが完了してから初期化処理を実行
window.onload = () => {
    // 1. シーン、カメラ、レンダラーのセットアップ
    const width = plotContainer.clientWidth;
    const height = plotContainer.clientHeight;
    
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    renderer = new THREE.WebGLRenderer();
    renderer.setSize(width, height);
    plotContainer.appendChild(renderer.domElement);
    
    camera.position.z = 3.0;
    camera.position.y = 0.0; // ★ 修正: カメラのY位置をリセット
    initialCameraZ = camera.position.z;

    // 2. 3D空間にプロットする頂点の生成
    const vertices = [];
    const colors = [];
    const sizes = [];
    const size = 1; 
    const divisions = 32;

    for (let r = 0; r <= divisions; r++) {
        for (let g = 0; g <= divisions; g++) {
            for (let b = 0; b <= divisions; b++) {
                const x = (r / divisions - 0.5) * size * 2;
                const y = (g / divisions - 0.5) * size * 2;
                const z = (b / divisions - 0.5) * size * 2;
                vertices.push(x, y, z);
                const colorR = r / divisions;
                const colorG = g / divisions;
                const colorB = b / divisions;
                colors.push(colorR, colorG, colorB);
                sizes.push(1.0);
            }
        }
    }

    // 3. ポイント（点）ジオメトリの作成
    geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    material = new THREE.ShaderMaterial({
        uniforms: {
            pointSize: { value: parseFloat(pointSizeSlider.value) }
        },
        vertexShader: `
            attribute float aSize;
            varying vec3 vColor;
            uniform float pointSize;
            void main() {
                vColor = color;
                vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = aSize * pointSize * 50.0;
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            varying vec3 vColor;
            void main() {
                gl_FragColor = vec4(vColor, 1.0);
            }
        `,
        transparent: true,
        vertexColors: true
    });
    points = new THREE.Points(geometry, material);
    scene.add(points);

    // ウィンドウサイズ変更時の処理
    window.addEventListener('resize', () => {
        const width = plotContainer.clientWidth;
        const height = plotContainer.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    });

    // 4. アニメーションループ
    const animate = () => {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    };
    animate();

    // 5. RGBスライダーの値を読み取り、点を強調する関数
    const updateHighlight = () => {
        clearTimeout(debounceTimeout);
        debounceTimeout = setTimeout(() => {
            const r = parseInt(highlightRSlider.value);
            const g = parseInt(highlightGSlider.value);
            const b = parseInt(highlightBSlider.value);
            const sizes = geometry.attributes.aSize.array;
            const colors = geometry.attributes.color.array;
            const baseSize = 1.0;
            const tolerance = 15;
            let minDistance = Infinity;
            let highlightedColor = new THREE.Color();
            for (let i = 0; i < colors.length / 3; i++) {
                const pointR = Math.round(colors[i * 3] * 255);
                const pointG = Math.round(colors[i * 3 + 1] * 255);
                const pointB = Math.round(colors[i * 3 + 2] * 255);
                const distance = Math.sqrt(
                    Math.pow(r - pointR, 2) + Math.pow(g - pointG, 2) + Math.pow(b - pointB, 2)
                );
                if (distance < tolerance) {
                    sizes[i] = baseSize * 10;
                } else {
                    sizes[i] = baseSize;
                }
                if (distance < minDistance) {
                    minDistance = distance;
                    highlightedColor.setRGB(pointR / 255, pointG / 255, pointB / 255);
                }
            }
            geometry.attributes.aSize.needsUpdate = true;
            colorCodeOutput.textContent = `#${highlightedColor.getHexString().toUpperCase()}`;
            colorPreviewBox.style.backgroundColor = `#${highlightedColor.getHexString()}`;
        }, 10);
    };

    // 6. イベントリスナーの設定
    pointSizeSlider.addEventListener('input', () => {
        material.uniforms.pointSize.value = parseFloat(pointSizeSlider.value);
        pointSizeValueSpan.textContent = parseFloat(pointSizeSlider.value).toFixed(2);
        updateHighlight();
    });
    highlightRSlider.addEventListener('input', () => {
        updateHighlight();
        highlightRValueSpan.textContent = highlightRSlider.value;
    });
    highlightGSlider.addEventListener('input', () => {
        updateHighlight();
        highlightGValueSpan.textContent = highlightGSlider.value;
    });
    highlightBSlider.addEventListener('input', () => {
        updateHighlight();
        highlightBValueSpan.textContent = highlightBSlider.value;
    });

    // 7. マウスとタッチ操作のロジック
    const plotCanvas = renderer.domElement;
    plotCanvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        previousMousePosition = { x: e.clientX, y: e.clientY };
    });
    plotCanvas.addEventListener('mouseup', () => {
        isDragging = false;
    });
    plotCanvas.addEventListener('mousemove', (e) => {
        if (isDragging) {
            handleRotation(e);
        }
    });

    plotCanvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        isDragging = true;
        const touch = e.touches.item(0);
        previousMousePosition = { x: touch.clientX, y: touch.clientY };
        if (e.touches.length === 2) {
            initialPinchDistance = getPinchDistance(e.touches);
            initialCameraZ = camera.position.z;
        } else {
            initialPinchDistance = null;
        }
    });
    plotCanvas.addEventListener('touchend', () => {
        isDragging = false;
        initialPinchDistance = null;
    });
    plotCanvas.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        if (e.touches.length === 1) {
            handleTouchRotation(e);
        } else if (e.touches.length === 2 && initialPinchDistance !== null) {
            const currentPinchDistance = getPinchDistance(e.touches);
            const scaleFactor = currentPinchDistance / initialPinchDistance;
            camera.position.z = initialCameraZ / scaleFactor;
        }
    });
    
    const sliders = document.querySelectorAll('.ui-panel input[type="range"]');
    sliders.forEach(slider => {
        slider.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });
        slider.addEventListener('touchstart', (e) => {
            e.stopPropagation();
        });
    });

    updateHighlight();
    pointSizeValueSpan.textContent = parseFloat(pointSizeSlider.value).toFixed(2);
    highlightRValueSpan.textContent = highlightRSlider.value;
    highlightGValueSpan.textContent = highlightGSlider.value;
    highlightBValueSpan.textContent = highlightBSlider.value;
};

const getPinchDistance = (touches) => {
    const touch1 = touches.item(0);
    const touch2 = touches.item(1);
    return Math.sqrt(
        Math.pow(touch2.pageX - touch1.pageX, 2) + Math.pow(touch2.pageY - touch1.pageY, 2)
    );
};

const handleRotation = (event) => {
    const deltaMove = {
        x: event.clientX - previousMousePosition.x,
        y: event.clientY - previousMousePosition.y
    };
    points.rotation.y += deltaMove.x * 0.005;
    points.rotation.x += deltaMove.y * 0.005;
    previousMousePosition = { x: event.clientX, y: event.clientY };
};

const handleTouchRotation = (event) => {
    const touch = event.touches.item(0);
    const deltaMove = {
        x: touch.clientX - previousMousePosition.x,
        y: touch.clientY - previousMousePosition.y
    };
    points.rotation.y += deltaMove.x * 0.005;
    points.rotation.x += deltaMove.y * 0.005;
    previousMousePosition = { x: touch.clientX, y: touch.clientY };
};
