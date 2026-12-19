// ==================== 轻颜修图 APP ====================
(function () {
    'use strict';

    // ===== 状态管理 =====
    const state = {
        originalImage: null,    // 原始Image对象
        currentCanvas: null,    // 当前显示的canvas
        history: [],            // 操作历史
        historyIndex: -1,
        rotation: 0,
        flipH: false,
        flipV: false,
        filters: {
            brightness: 0,
            contrast: 0,
            saturation: 0,
            warmth: 0,
            sharpness: 0
        },
        currentFilter: 'none',
        cropMode: false,
        cropRatio: 'free'
    };

    // ===== DOM元素 =====
    const $ = (id) => document.getElementById(id);
    const uploadView = $('uploadView');
    const editorView = $('editorView');
    const canvasContainer = $('canvasContainer');
    const editorCanvas = $('editorCanvas');
    const ctx = editorCanvas.getContext('2d');
    const toast = $('toast');
    const loadingMask = $('loadingMask');

    // ===== 滤镜定义 =====
    const FILTERS = [
        { name: '原图', id: 'none', css: 'none' },
        { name: '黑白', id: 'grayscale', css: 'grayscale(100%)' },
        { name: '复古', id: 'vintage', css: 'sepia(60%) contrast(120%) brightness(90%)' },
        { name: '暖阳', id: 'warm', css: 'saturate(130%) hue-rotate(-10deg) brightness(105%)' },
        { name: '冷调', id: 'cool', css: 'saturate(110%) hue-rotate(15deg) brightness(95%)' },
        { name: '清新', id: 'fresh', css: 'brightness(110%) saturate(120%) contrast(95%)' },
        { name: '胶片', id: 'film', css: 'contrast(110%) saturate(85%) sepia(20%) brightness(95%)' },
        { name: '日系', id: 'japanese', css: 'brightness(108%) contrast(92%) saturate(90%) hue-rotate(5deg)' },
        { name: '赛博', id: 'cyber', css: 'saturate(150%) hue-rotate(30deg) contrast(120%)' },
        { name: '褪色', id: 'fade', css: 'contrast(85%) brightness(108%) saturate(80%)' },
        { name: '浓郁', id: 'rich', css: 'saturate(140%) contrast(110%)' },
        { name: '冷白', id: 'coolwhite', css: 'brightness(105%) contrast(105%) hue-rotate(-5deg) saturate(90%)' }
    ];

    // ===== 初始化 =====
    function init() {
        bindEvents();
        renderFilterList();
    }

    // ===== 事件绑定 =====
    function bindEvents() {
        // 上传
        $('btnCamera').addEventListener('click', () => $('cameraInput').click());
        $('btnAlbum').addEventListener('click', () => $('albumInput').click());
        $('cameraInput').addEventListener('change', handleFileSelect);
        $('albumInput').addEventListener('change', handleFileSelect);

        // 顶部按钮
        $('btnBack').addEventListener('click', handleBack);
        $('btnSave').addEventListener('click', handleSave);

        // 工具Tab切换
        document.querySelectorAll('.tool-tab').forEach(tab => {
            tab.addEventListener('click', function () {
                const tool = this.dataset.tool;
                switchTool(tool);
            });
        });

        // 调节滑块
        ['brightness', 'contrast', 'saturation', 'warmth', 'sharpness'].forEach(id => {
            const slider = $(id);
            const valDisplay = $(id + 'Val');
            slider.addEventListener('input', function () {
                valDisplay.textContent = this.value;
                state.filters[id] = parseInt(this.value);
                applyEdits();
            });
        });

        // 重置调节
        $('resetAdjust').addEventListener('click', () => {
            ['brightness', 'contrast', 'saturation', 'warmth', 'sharpness'].forEach(id => {
                $(id).value = 0;
                $(id + 'Val').textContent = '0';
                state.filters[id] = 0;
            });
            applyEdits();
            showToast('已重置调节');
        });

        // 变换按钮
        document.querySelectorAll('.transform-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                const action = this.dataset.action;
                handleTransform(action);
            });
        });

        // 裁剪
        $('cropCancel').addEventListener('click', cancelCrop);
        $('cropConfirm').addEventListener('click', confirmCrop);
        document.querySelectorAll('.ratio-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                document.querySelectorAll('.ratio-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                state.cropRatio = this.dataset.ratio;
                resetCropBox();
            });
        });

        // 手势缩放
        initPinchZoom();
    }

    // ===== 文件选择 =====
    function handleFileSelect(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (ev) {
            const img = new Image();
            img.onload = function () {
                state.originalImage = img;
                state.rotation = 0;
                state.flipH = false;
                state.flipV = false;
                state.filters = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, sharpness: 0 };
                state.currentFilter = 'none';
                state.history = [];
                state.historyIndex = -1;
                enterEditor();
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    }

    // ===== 进入编辑界面 =====
    function enterEditor() {
        uploadView.classList.add('hidden');
        editorView.classList.remove('hidden');
        $('topTitle').textContent = '编辑照片';
        $('btnBack').style.display = 'flex';

        // 重置调节UI
        ['brightness', 'contrast', 'saturation', 'warmth', 'sharpness'].forEach(id => {
            $(id).value = 0;
            $(id + 'Val').textContent = '0';
        });

        // 重置滤镜选中
        document.querySelectorAll('.filter-item').forEach((item, i) => {
            item.classList.toggle('active', i === 0);
        });

        renderCanvas();
        pushHistory();
    }

    // ===== 渲染Canvas =====
    function renderCanvas() {
        const img = state.originalImage;
        if (!img) return;

        const containerRect = canvasContainer.getBoundingClientRect();
        const maxW = containerRect.width - 24;
        const maxH = containerRect.height - 24;

        // 考虑旋转后的尺寸
        const rad = state.rotation * Math.PI / 180;
        const swapped = Math.abs(state.rotation % 180) === 90;
        let w = swapped ? img.height : img.width;
        let h = swapped ? img.width : img.height;

        const scale = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * scale);
        h = Math.round(h * scale);

        editorCanvas.width = w;
        editorCanvas.height = h;

        ctx.save();
        ctx.clearRect(0, 0, w, h);

        // 应用变换
        ctx.translate(w / 2, h / 2);
        ctx.rotate(rad);
        ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);

        const drawW = swapped ? h : w;
        const drawH = swapped ? w : h;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        // 应用CSS滤镜到canvas显示
        applyCSSFilter();
    }

    // ===== 应用CSS滤镜（预览用） =====
    function applyCSSFilter() {
        const f = state.filters;
        const filterObj = FILTERS.find(fl => fl.id === state.currentFilter);
        const baseFilter = filterObj && filterObj.id !== 'none' ? filterObj.css : 'none';

        const parts = [];
        if (baseFilter !== 'none') parts.push(baseFilter);
        if (f.brightness !== 0) parts.push(`brightness(${100 + f.brightness}%)`);
        if (f.contrast !== 0) parts.push(`contrast(${100 + f.contrast}%)`);
        if (f.saturation !== 0) parts.push(`saturate(${100 + f.saturation}%)`);
        if (f.warmth !== 0) {
            const hue = f.warmth > 0 ? -f.warmth * 0.3 : -f.warmth * 0.3;
            parts.push(`hue-rotate(${hue}deg)`);
        }

        editorCanvas.style.filter = parts.length > 0 ? parts.join(' ') : 'none';
    }

    // ===== 应用所有编辑 =====
    function applyEdits() {
        renderCanvas();
    }

    // ===== 工具切换 =====
    function switchTool(tool) {
        document.querySelectorAll('.tool-tab').forEach(t => t.classList.toggle('active', t.dataset.tool === tool));
        document.querySelectorAll('.tool-panel').forEach(p => p.classList.remove('active'));
        $(`panel-${tool}`).classList.add('active');

        if (tool === 'crop') {
            enterCropMode();
        } else if (state.cropMode) {
            exitCropMode();
        }
    }

    // ===== 变换操作 =====
    function handleTransform(action) {
        switch (action) {
            case 'rotateLeft': state.rotation = (state.rotation - 90 + 360) % 360; break;
            case 'rotateRight': state.rotation = (state.rotation + 90) % 360; break;
            case 'flipH': state.flipH = !state.flipH; break;
            case 'flipV': state.flipV = !state.flipV; break;
        }
        renderCanvas();
        pushHistory();
    }

    // ===== 滤镜列表渲染 =====
    function renderFilterList() {
        const list = $('filterList');
        list.innerHTML = '';
        FILTERS.forEach((filter, index) => {
            const item = document.createElement('div');
            item.className = `filter-item${index === 0 ? ' active' : ''}`;
            item.innerHTML = `
                <div class="filter-thumb">
                    <canvas width="64" height="64"></canvas>
                </div>
                <div class="filter-name">${filter.name}</div>
            `;
            item.addEventListener('click', () => {
                document.querySelectorAll('.filter-item').forEach(f => f.classList.remove('active'));
                item.classList.add('active');
                state.currentFilter = filter.id;
                applyEdits();
            });
            list.appendChild(item);

            // 渲染缩略图
            if (state.originalImage) {
                drawFilterThumb(item.querySelector('canvas'), filter);
            }
        });
    }

    function drawFilterThumb(canvas, filter) {
        const ctx = canvas.getContext('2d');
        const img = state.originalImage;
        if (!img) return;

        const scale = Math.min(64 / img.width, 64 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const x = (64 - w) / 2;
        const y = (64 - h) / 2;

        ctx.filter = filter.id === 'none' ? 'none' :
            filter.css.replace(/(\w+)\(([^)]+)\)/g, (match, fn, val) => {
                // CSS filter functions map directly to canvas filter
                return match;
            });
        ctx.drawImage(img, x, y, w, h);
    }

    // ===== 裁剪功能 =====
    let cropState = { x: 0, y: 0, w: 0, h: 0 };
    let isDraggingCrop = false;
    let isResizingCrop = false;
    let dragStartX, dragStartY, cropStartX, cropStartY, cropStartW, cropStartH;
    let activeCorner = null;

    function enterCropMode() {
        state.cropMode = true;
        const overlay = $('cropOverlay');
        const cropBox = $('cropBox');
        overlay.classList.remove('hidden');

        const canvasRect = editorCanvas.getBoundingClientRect();
        const containerRect = canvasContainer.getBoundingClientRect();
        const offsetX = canvasRect.left - containerRect.left;
        const offsetY = canvasRect.top - containerRect.top;

        const margin = Math.min(canvasRect.width, canvasRect.height) * 0.1;
        cropState = {
            x: offsetX + margin,
            y: offsetY + margin,
            w: canvasRect.width - margin * 2,
            h: canvasRect.height - margin * 2
        };

        updateCropBoxUI();
        bindCropEvents();
    }

    function exitCropMode() {
        state.cropMode = false;
        $('cropOverlay').classList.add('hidden');
        unbindCropEvents();
    }

    function cancelCrop() {
        exitCropMode();
        // 切回滤镜tab
        switchTool('filter');
    }

    function confirmCrop() {
        const canvasRect = editorCanvas.getBoundingClientRect();
        const containerRect = canvasContainer.getBoundingClientRect();

        const scaleX = editorCanvas.width / canvasRect.width;
        const scaleY = editorCanvas.height / canvasRect.height;

        const cropX = (cropState.x - (canvasRect.left - containerRect.left)) * scaleX;
        const cropY = (cropState.y - (canvasRect.top - containerRect.top)) * scaleY;
        const cropW = cropState.w * scaleX;
        const cropH = cropState.h * scaleY;

        // 裁剪canvas
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = Math.round(cropW);
        tempCanvas.height = Math.round(cropH);
        const tempCtx = tempCanvas.getContext('2d');

        // 渲染当前效果到临时canvas
        tempCtx.drawImage(editorCanvas,
            Math.max(0, cropX), Math.max(0, cropY),
            Math.min(cropW, editorCanvas.width - cropX),
            Math.min(cropH, editorCanvas.height - cropY),
            0, 0, tempCanvas.width, tempCanvas.height
        );

        // 更新原图为裁剪结果
        const newImg = new Image();
        newImg.onload = function () {
            state.originalImage = newImg;
            state.rotation = 0;
            state.flipH = false;
            state.flipV = false;
            renderCanvas();
            pushHistory();
        };
        newImg.src = tempCanvas.toDataURL('image/png');

        exitCropMode();
        switchTool('filter');
        showToast('裁剪完成');
    }

    function updateCropBoxUI() {
        const cropBox = $('cropBox');
        cropBox.style.left = cropState.x + 'px';
        cropBox.style.top = cropState.y + 'px';
        cropBox.style.width = cropState.w + 'px';
        cropBox.style.height = cropState.h + 'px';
    }

    function resetCropBox() {
        const canvasRect = editorCanvas.getBoundingClientRect();
        const containerRect = canvasContainer.getBoundingClientRect();
        const offsetX = canvasRect.left - containerRect.left;
        const offsetY = canvasRect.top - containerRect.top;

        let w = canvasRect.width * 0.8;
        let h = canvasRect.height * 0.8;

        if (state.cropRatio !== 'free') {
            const [rw, rh] = state.cropRatio.split(':').map(Number);
            const ratio = rw / rh;
            if (w / h > ratio) { w = h * ratio; }
            else { h = w / ratio; }
        }

        cropState = {
            x: offsetX + (canvasRect.width - w) / 2,
            y: offsetY + (canvasRect.height - h) / 2,
            w, h
        };
        updateCropBoxUI();
    }

    function bindCropEvents() {
        const overlay = $('cropOverlay');
        const cropBox = $('cropBox');

        overlay.addEventListener('touchstart', onCropPointerDown, { passive: false });
        overlay.addEventListener('touchmove', onCropPointerMove, { passive: false });
        overlay.addEventListener('touchend', onCropPointerUp);
        overlay.addEventListener('mousedown', onCropPointerDown);
        document.addEventListener('mousemove', onCropPointerMove);
        document.addEventListener('mouseup', onCropPointerUp);
    }

    function unbindCropEvents() {
        const overlay = $('cropOverlay');
        overlay.removeEventListener('touchstart', onCropPointerDown);
        overlay.removeEventListener('touchmove', onCropPointerMove);
        overlay.removeEventListener('touchend', onCropPointerUp);
        overlay.removeEventListener('mousedown', onCropPointerDown);
        document.removeEventListener('mousemove', onCropPointerMove);
        document.removeEventListener('mouseup', onCropPointerUp);
    }

    function getPoint(e) {
        if (e.touches && e.touches.length > 0) {
            return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
        return { x: e.clientX, y: e.clientY };
    }

    function onCropPointerDown(e) {
        const point = getPoint(e);
        const cropBox = $('cropBox');
        const rect = cropBox.getBoundingClientRect();

        // 检查是否点击了调整手柄
        const handle = e.target.closest('.crop-handle');
        if (handle) {
            isResizingCrop = true;
            activeCorner = handle.dataset.corner;
        } else if (e.target.closest('.crop-box')) {
            isDraggingCrop = true;
        } else {
            return;
        }

        dragStartX = point.x;
        dragStartY = point.y;
        cropStartX = cropState.x;
        cropStartY = cropState.y;
        cropStartW = cropState.w;
        cropStartH = cropState.h;
        e.preventDefault();
    }

    function onCropPointerMove(e) {
        if (!isDraggingCrop && !isResizingCrop) return;
        e.preventDefault();

        const point = getPoint(e);
        const dx = point.x - dragStartX;
        const dy = point.y - dragStartY;

        const containerRect = canvasContainer.getBoundingClientRect();
        const canvasRect = editorCanvas.getBoundingClientRect();
        const minSize = 40;

        if (isDraggingCrop) {
            let newX = cropStartX + dx;
            let newY = cropStartY + dy;
            const minX = canvasRect.left - containerRect.left;
            const minY = canvasRect.top - containerRect.top;
            const maxX = minX + canvasRect.width - cropState.w;
            const maxY = minY + canvasRect.height - cropState.h;

            cropState.x = Math.max(minX, Math.min(maxX, newX));
            cropState.y = Math.max(minY, Math.min(maxY, newY));
        } else if (isResizingCrop) {
            let newX = cropStartX, newY = cropStartY, newW = cropStartW, newH = cropStartH;

            if (activeCorner.includes('l')) {
                newW = cropStartW - dx;
                newX = cropStartX + dx;
            }
            if (activeCorner.includes('r')) {
                newW = cropStartW + dx;
            }
            if (activeCorner.includes('t')) {
                newH = cropStartH - dy;
                newY = cropStartY + dy;
            }
            if (activeCorner.includes('b')) {
                newH = cropStartH + dy;
            }

            // 约束比例
            if (state.cropRatio !== 'free') {
                const [rw, rh] = state.cropRatio.split(':').map(Number);
                const ratio = rw / rh;
                if (newW / newH > ratio) { newH = newW / ratio; }
                else { newW = newH * ratio; }
            }

            if (newW >= minSize && newH >= minSize) {
                cropState.x = newX;
                cropState.y = newY;
                cropState.w = newW;
                cropState.h = newH;
            }
        }

        updateCropBoxUI();
    }

    function onCropPointerUp() {
        isDraggingCrop = false;
        isResizingCrop = false;
        activeCorner = null;
    }

    // ===== 保存图片 =====
    async function handleSave() {
        if (!state.originalImage) return;

        loadingMask.classList.remove('hidden');

        try {
            // 创建高分辨率输出canvas
            const img = state.originalImage;
            const outputCanvas = document.createElement('canvas');
            const outCtx = outputCanvas.getContext('2d');

            const swapped = Math.abs(state.rotation % 180) === 90;
            outputCanvas.width = swapped ? img.height : img.width;
            outputCanvas.height = swapped ? img.width : img.height;

            outCtx.save();
            outCtx.translate(outputCanvas.width / 2, outputCanvas.height / 2);
            outCtx.rotate(state.rotation * Math.PI / 180);
            outCtx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);

            const drawW = swapped ? outputCanvas.height : outputCanvas.width;
            const drawH = swapped ? outputCanvas.width : outputCanvas.height;
            outCtx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            outCtx.restore();

            // 应用滤镜（像素级处理）
            applyPixelFilters(outCtx, outputCanvas.width, outputCanvas.height);

            // 导出
            const dataUrl = outputCanvas.toDataURL('image/jpeg', 0.92);

            // 下载
            const link = document.createElement('a');
            link.download = `轻颜修图_${Date.now()}.jpg`;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            showToast('已保存到相册');
        } catch (err) {
            showToast('保存失败，请重试');
            console.error(err);
        } finally {
            loadingMask.classList.add('hidden');
        }
    }

    // ===== 像素级滤镜处理 =====
    function applyPixelFilters(ctx, w, h) {
        const f = state.filters;
        const needsAdjust = f.brightness !== 0 || f.contrast !== 0 || f.saturation !== 0 || f.warmth !== 0;
        const filterObj = FILTERS.find(fl => fl.id === state.currentFilter);
        const needsFilter = filterObj && filterObj.id !== 'none';

        if (!needsAdjust && !needsFilter) return;

        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const brightnessAdj = f.brightness * 2.55;
        const contrastAdj = f.contrast;
        const contrastFactor = (259 * (contrastAdj + 255)) / (255 * (259 - contrastAdj));
        const satAdj = 1 + f.saturation / 100;
        const warmthAdj = f.warmth / 100;

        for (let i = 0; i < data.length; i += 4) {
            let r = data[i], g = data[i + 1], b = data[i + 2];

            // 亮度
            if (f.brightness !== 0) {
                r += brightnessAdj; g += brightnessAdj; b += brightnessAdj;
            }

            // 对比度
            if (f.contrast !== 0) {
                r = contrastFactor * (r - 128) + 128;
                g = contrastFactor * (g - 128) + 128;
                b = contrastFactor * (b - 128) + 128;
            }

            // 饱和度
            if (f.saturation !== 0) {
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                r = gray + satAdj * (r - gray);
                g = gray + satAdj * (g - gray);
                b = gray + satAdj * (b - gray);
            }

            // 色温
            if (f.warmth !== 0) {
                if (warmthAdj > 0) {
                    r += warmthAdj * 30;
                    b -= warmthAdj * 20;
                } else {
                    b -= warmthAdj * 30;
                    r += warmthAdj * 20;
                }
            }

            // 滤镜效果
            if (needsFilter) {
                switch (filterObj.id) {
                    case 'grayscale':
                        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                        r = g = b = gray;
                        break;
                    case 'vintage':
                        r = r * 0.9 + g * 0.5 + b * 0.2;
                        g = g * 0.7 + b * 0.3;
                        b = b * 0.5;
                        break;
                    case 'warm':
                        r = Math.min(255, r * 1.1);
                        b = b * 0.9;
                        break;
                    case 'cool':
                        b = Math.min(255, b * 1.1);
                        r = r * 0.9;
                        break;
                    case 'fresh':
                        r = Math.min(255, r * 1.05);
                        g = Math.min(255, g * 1.05);
                        break;
                    case 'film':
                        r = r * 0.95 + 20;
                        g = g * 0.92 + 15;
                        b = b * 0.88 + 10;
                        break;
                    case 'cyber':
                        r = Math.min(255, r * 1.2);
                        g = g * 0.9;
                        b = Math.min(255, b * 1.3);
                        break;
                    case 'fade':
                        r = r * 0.85 + 30;
                        g = g * 0.85 + 30;
                        b = b * 0.85 + 30;
                        break;
                    case 'rich':
                        r = Math.min(255, r * 1.15);
                        g = Math.min(255, g * 1.1);
                        b = Math.min(255, b * 1.15);
                        break;
                }
            }

            data[i] = Math.max(0, Math.min(255, r));
            data[i + 1] = Math.max(0, Math.min(255, g));
            data[i + 2] = Math.max(0, Math.min(255, b));
        }

        ctx.putImageData(imageData, 0, 0);
    }

    // ===== 历史记录 =====
    function pushHistory() {
        if (!editorCanvas) return;
        const dataUrl = editorCanvas.toDataURL('image/jpeg', 0.8);
        state.history = state.history.slice(0, state.historyIndex + 1);
        state.history.push(dataUrl);
        state.historyIndex++;
        if (state.history.length > 20) {
            state.history.shift();
            state.historyIndex--;
        }
    }

    function undo() {
        if (state.historyIndex > 0) {
            state.historyIndex--;
            const img = new Image();
            img.onload = function () {
                state.originalImage = img;
                renderCanvas();
            };
            img.src = state.history[state.historyIndex];
        }
    }

    // ===== 返回处理 =====
    function handleBack() {
        if (state.cropMode) {
            cancelCrop();
            return;
        }
        editorView.classList.add('hidden');
        uploadView.classList.remove('hidden');
        $('topTitle').textContent = '轻颜修图';
        $('btnBack').style.display = 'none';
        state.originalImage = null;
    }

    // ===== 手势缩放 =====
    function initPinchZoom() {
        let scale = 1;
        let lastScale = 1;

        canvasContainer.addEventListener('touchstart', function (e) {
            if (state.cropMode) return;
            if (e.touches.length === 2) {
                lastScale = getPinchScale(e);
            }
        }, { passive: false });

        canvasContainer.addEventListener('touchmove', function (e) {
            if (state.cropMode) return;
            if (e.touches.length === 2) {
                e.preventDefault();
                const newScale = getPinchScale(e);
                const delta = newScale / lastScale;
                scale = Math.max(0.5, Math.min(3, scale * delta));
                editorCanvas.style.transform = `scale(${scale})`;
                lastScale = newScale;
            }
        }, { passive: false });

        canvasContainer.addEventListener('touchend', function () {
            scale = 1;
            editorCanvas.style.transform = '';
        });
    }

    function getPinchScale(e) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    // ===== Toast =====
    let toastTimer = null;
    function showToast(msg) {
        toast.textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.add('hidden'), 2000);
    }

    // ===== 启动 =====
    init();
})();
