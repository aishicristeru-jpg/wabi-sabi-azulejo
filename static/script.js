document.addEventListener('DOMContentLoaded', () => {

    // Get the main canvas and its context
    const canvas = document.getElementById('azulejoCanvas');
    if (!canvas) {
        console.error("Canvas element not found!");
        return;
    }
    const ctx = canvas.getContext('2d');
    const downloadLink = document.getElementById('downloadLink');

    // Get all the buttons
    const drawButton = document.getElementById('drawButton');
    const surpriseButton = document.getElementById('surpriseButton');
    const fractureButton = document.getElementById('fractureButton');
    const wabiSabiButton = document.getElementById('wabiSabiButton');
    const clearButton = document.getElementById('clearButton');
    const undoButton = document.getElementById('undoButton');
    const redoButton = document.getElementById('redoButton');
    const saveButton = document.getElementById('saveButton');

    // Global variables
    let activeColor = '#0033a0';
    let selectedLayers = [];
    let isDrawn = false;
    let isFractured = false;
    let isRepaired = false;
    let fractureMode = false;
    let isDrawingLine = false;
    let lineStartX, lineStartY;
    let fractureLines = [];
    let historyStack = [];
    let redoStack = [];

    // Configuration
    const colors = [
        { name: 'Portuguese Blue', hex: '#0033a0' },
        { name: 'Ochre Yellow', hex: '#e8a317' },
        { name: 'Forest Green', hex: '#006400' },
        { name: 'Terracotta', hex: '#b85c38' },
    ];
    const patternList = [
        { id: 'pattern1', name: 'Floral Medallion' }, { id: 'pattern2', name: 'Enclosing Swirls' },
        { id: 'pattern3', name: 'Geometric Wave' }, { id: 'pattern4', name: 'Carpet Star' },
        { id: 'pattern5', name: 'Repeating Starfield' }, { id: 'pattern6', name: 'Linear Weave' },
        { id: 'pattern7', name: 'Corner Accents' }, { id: 'pattern8', name: 'Central Motif' },
        { id: 'pattern9', name: 'Lisbon Star' }, { id: 'pattern10', name: 'Royal Diamond' },
        { id: 'pattern11', name: 'Four Petal Bloom' }, { id: 'pattern12', name: 'Sintra Cross' },
    ];

    // Event Listeners
    if (drawButton) drawButton.addEventListener('click', drawTile);
    if (surpriseButton) surpriseButton.addEventListener('click', surpriseMe);
    if (fractureButton) fractureButton.addEventListener('click', toggleFractureMode);
    if (wabiSabiButton) wabiSabiButton.addEventListener('click', addWabiSabi);
    if (clearButton) clearButton.addEventListener('click', clearCanvas);
    if (undoButton) undoButton.addEventListener('click', undoLastAction);
    if (redoButton) redoButton.addEventListener('click', redoLastAction);
    if (saveButton) saveButton.addEventListener('click', saveTile);
    canvas.addEventListener('mousedown', startLine);
    canvas.addEventListener('mouseup', endLine);

    // Initial setup
    setupControls();
    clearCanvas();

    // --- FUNCTIONS ---

    function setupControls() {
        const colorPalette = document.getElementById('color-palette');
        colors.forEach((color, index) => {
            const swatch = document.createElement('div');
            swatch.className = 'color-swatch';
            swatch.style.backgroundColor = color.hex;
            if (index === 0) swatch.classList.add('active');
            swatch.addEventListener('click', () => {
                activeColor = color.hex;
                document.querySelectorAll('.color-swatch, #custom-color-picker').forEach(s => s.classList.remove('active'));
                swatch.classList.add('active');
            });
            colorPalette.appendChild(swatch);
        });
        const colorPickerContainer = document.getElementById('custom-color-picker-container');
        const colorPicker = document.createElement('input');
        colorPicker.type = 'color';
        colorPicker.id = 'custom-color-picker';
        colorPicker.value = '#ffffff';
        colorPickerContainer.appendChild(colorPicker);
        colorPicker.addEventListener('input', (e) => {
            activeColor = e.target.value;
            document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
            colorPicker.classList.add('active');
        });
        colorPicker.addEventListener('click', () => {
            document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
            colorPicker.classList.add('active');
        });
        const patternSelector = document.getElementById('pattern-selector');
        patternList.forEach(patternInfo => {
            const container = document.createElement('div');
            const preview = document.createElement('div');
            preview.className = 'pattern-preview';
            preview.dataset.patternId = patternInfo.id;
            const prevCanvas = document.createElement('canvas');
            prevCanvas.width = 50;
            prevCanvas.height = 50;
            const prevCtx = prevCanvas.getContext('2d');
            prevCtx.scale(0.1, 0.1);
            prevCtx.fillStyle = '#fcfcfc';
            prevCtx.fillRect(0, 0, 500, 500);
            const drawFunc = getPatternFunction(patternInfo.id);
            if (drawFunc) drawFunc(prevCtx, '#0033a0');
            preview.style.backgroundImage = `url(${prevCanvas.toDataURL()})`;
            container.appendChild(preview);
            patternSelector.appendChild(container);
            preview.addEventListener('click', () => {
                const existingLayerIndex = selectedLayers.findIndex(l => l.id === patternInfo.id);
                if (existingLayerIndex > -1) {
                    if (selectedLayers[existingLayerIndex].color === activeColor) {
                        selectedLayers.splice(existingLayerIndex, 1);
                        preview.classList.remove('active');
                        preview.style.borderColor = '#4b5563';
                    } else {
                        selectedLayers[existingLayerIndex].color = activeColor;
                        preview.style.borderColor = activeColor;
                    }
                } else {
                    selectedLayers.push({ id: patternInfo.id, color: activeColor });
                    preview.classList.add('active');
                    preview.style.borderColor = activeColor;
                }
            });
        });
    }

    function addActionToHistory(action) {
        historyStack.push(action);
        redoStack = [];
    }

    function clearCanvas() {
        isDrawn = false;
        isFractured = false;
        isRepaired = false;
        fractureMode = false;
        fractureLines = [];
        historyStack = [];
        redoStack = [];
        document.querySelectorAll('.pattern-preview').forEach(p => {
            p.classList.remove('active');
            p.style.borderColor = '#4b5563';
        });
        selectedLayers = [];
        redrawCanvas();
        updateButtonStates();
    }

    function drawTile() {
        isDrawn = true;
        addActionToHistory({ type: 'draw', layers: JSON.parse(JSON.stringify(selectedLayers)) });
        redrawCanvas();
        updateButtonStates();
    }

    function surpriseMe() {
        clearCanvas();
        const numPatterns = Math.floor(Math.random() * 2) + 2;
        const shuffledPatterns = [...patternList].sort(() => 0.5 - Math.random());
        const randomPatterns = shuffledPatterns.slice(0, numPatterns);
        selectedLayers = randomPatterns.map(patternInfo => {
            const randomColor = colors[Math.floor(Math.random() * colors.length)].hex;
            const preview = document.querySelector(`.pattern-preview[data-pattern-id="${patternInfo.id}"]`);
            if (preview) {
                preview.classList.add('active');
                preview.style.borderColor = randomColor;
            }
            return { id: patternInfo.id, color: randomColor };
        });
        drawTile();
    }

    function toggleFractureMode() {
        fractureMode = !fractureMode;
        if (!fractureMode && fractureLines.length > 0) {
            isFractured = true;
        }
        updateButtonStates();
    }

    function startLine(event) {
        if (!fractureMode) return;
        isDrawingLine = true;
        const rect = canvas.getBoundingClientRect();
        lineStartX = event.clientX - rect.left;
        lineStartY = event.clientY - rect.top;
    }

    function endLine(event) {
        if (!fractureMode || !isDrawingLine) return;
        isDrawingLine = false;
        const rect = canvas.getBoundingClientRect();
        const lineEndX = event.clientX - rect.left;
        const lineEndY = event.clientY - rect.top;
        const mainPath = generateFracturePath(lineStartX, lineStartY, lineEndX, lineEndY);
        const branches = generateBranchingCracks(mainPath);
        const fullPath = { main: mainPath, branches: branches };
        fractureLines.push(fullPath);
        addActionToHistory({ type: 'fracture', path: fullPath });
        drawFracture(fullPath);
        updateButtonStates();
    }

    function generateFracturePath(x1, y1, x2, y2) {
        const path = [{ x: x1, y: y1 }];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const segments = Math.max(10, distance / 15);
        const angle = Math.atan2(dy, dx);
        let currentX = x1;
        let currentY = y1;
        for (let i = 0; i < segments; i++) {
            const segmentLength = distance / segments;
            const randomAngle = angle + (Math.random() - 0.5) * 0.5;
            currentX += Math.cos(randomAngle) * segmentLength;
            currentY += Math.sin(randomAngle) * segmentLength;
            path.push({ x: currentX, y: currentY });
        }
        path.push({ x: x2, y: y2 });
        return path;
    }

    function generateBranchingCracks(mainPath) {
        const branches = [];
        const crackCount = 10 + Math.random() * 5;
        for (let i = 0; i < crackCount; i++) {
            const pointIndex = Math.floor(Math.random() * mainPath.length);
            const startX = mainPath[pointIndex].x;
            const startY = mainPath[pointIndex].y;
            branches.push(generateCrackPath(startX, startY, 20));
        }
        return branches;
    }

    function drawFracture(fullPath, color = '#4b5563', width = 2) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(fullPath.main[0].x, fullPath.main[0].y);
        for (let i = 1; i < fullPath.main.length; i++) {
            ctx.lineTo(fullPath.main[i].x, fullPath.main[i].y);
        }
        ctx.stroke();
        ctx.lineWidth = width > 1 ? width - 1 : 1;
        fullPath.branches.forEach(branch => {
            ctx.beginPath();
            ctx.moveTo(branch[0].x, branch[0].y);
            for (let i = 1; i < branch.length; i++) {
                ctx.lineTo(branch[i].x, branch[i].y);
            }
            ctx.stroke();
        });
        updateDownloadLink();
    }

    function addWabiSabi() {
        isRepaired = true;
        addActionToHistory({ type: 'repair' });
        redrawCanvas();
        updateButtonStates();
    }

    function rebuildStateFromHistory() {
        isDrawn = false;
        isFractured = false;
        isRepaired = false;
        fractureLines = [];
        selectedLayers = [];
        historyStack.forEach(action => {
            if (action.type === 'draw') {
                isDrawn = true;
                selectedLayers = action.layers;
            } else if (action.type === 'fracture') {
                isFractured = true;
                fractureLines.push(action.path);
            } else if (action.type === 'repair') {
                isRepaired = true;
            }
        });
        redrawCanvas();
        updateButtonStates();
    }

    function undoLastAction() {
        if (historyStack.length === 0) return;
        const actionToUndo = historyStack.pop();
        redoStack.push(actionToUndo);
        rebuildStateFromHistory();
    }

    function redoLastAction() {
        if (redoStack.length === 0) return;
        const actionToRedo = redoStack.pop();
        historyStack.push(actionToRedo);
        rebuildStateFromHistory();
    }

    function redrawCanvas() {
        ctx.fillStyle = '#fcfcfc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#e0e8f0';
        ctx.lineWidth = 15;
        ctx.strokeRect(0, 0, canvas.width, canvas.height);
        if (isDrawn) {
            selectedLayers.forEach(layer => {
                const drawFunction = getPatternFunction(layer.id);
                if (drawFunction) drawFunction(ctx, layer.color);
            });
        }
        const fractureColor = isRepaired ? '#daa520' : '#4b5563';
        const fractureWidth = isRepaired ? 3 : 2;
        if (fractureLines.length > 0) {
            fractureLines.forEach(path => {
                drawFracture(path, fractureColor, fractureWidth);
            });
        }
        updateDownloadLink();
    }

    function updateButtonStates() {
        const hasDrawAction = historyStack.some(action => action.type === 'draw');
        if (drawButton) drawButton.disabled = hasDrawAction;
        if (fractureButton) fractureButton.disabled = !hasDrawAction || isFractured;
        if (wabiSabiButton) wabiSabiButton.disabled = !isFractured || isRepaired;
        if (undoButton) undoButton.disabled = historyStack.length === 0;
        if (redoButton) redoButton.disabled = redoStack.length === 0;
        if (saveButton) saveButton.disabled = !hasDrawAction;
        if (fractureButton) {
            if (fractureMode) {
                fractureButton.textContent = 'Finish Fracturing';
                canvas.style.cursor = 'crosshair';
            } else {
                fractureButton.textContent = 'Fracture Tile';
                canvas.style.cursor = 'default';
            }
        }
    }

    async function saveTile() {
        if (!isDrawn) {
            alert("Please draw a tile before saving.");
            return;
        }
        saveButton.disabled = true;
        saveButton.textContent = 'Saving...';
        try {
            const imageDataUrl = canvas.toDataURL('image/png');
            const response = await fetch('/save_tile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image_data: imageDataUrl }),
            });
            const result = await response.json();
            if (response.ok) {
                alert(result.message);
            } else {
                throw new Error(result.message || 'Failed to save tile.');
            }
        } catch (error) {
            console.error('Error saving tile:', error);
            alert('An error occurred. Could not save the tile.');
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = 'Save Tile';
        }
    }

    function getPatternFunction(patternId) {
        switch (patternId) {
            case 'pattern1': return drawPattern1; case 'pattern2': return drawPattern2;
            case 'pattern3': return drawPattern3; case 'pattern4': return drawPattern4;
            case 'pattern5': return drawPattern5; case 'pattern6': return drawPattern6;
            case 'pattern7': return drawPattern7; case 'pattern8': return drawPattern8;
            case 'pattern9': return drawPattern9; case 'pattern10': return drawPattern10;
            case 'pattern11': return drawPattern11; case 'pattern12': return drawPattern12;
            default: return null;
        }
    }

    function generateCrackPath(startX, startY, maxLength) {
        const path = [{ x: startX, y: startY }];
        let currentX = startX;
        let currentY = startY;
        const length = maxLength + Math.random() * (maxLength / 2);
        let angle = Math.random() * Math.PI * 2;
        const segments = Math.max(5, length / 5);
        for (let i = 0; i < segments; i++) {
            const segmentLength = length / segments;
            angle += (Math.random() - 0.5) * 0.8;
            currentX += Math.cos(angle) * segmentLength;
            currentY += Math.sin(angle) * segmentLength;
            if (currentX < 0 || currentX > 500 || currentY < 0 || currentY > 500) {
                break;
            }
            path.push({ x: currentX, y: currentY });
        }
        return path;
    }

    function updateDownloadLink() {
        setTimeout(() => {
            if (downloadLink) {
                const dataUrl = canvas.toDataURL('image/png');
                downloadLink.href = dataUrl;
            }
        }, 200);
    }

    function drawPattern1(ctx, color) { ctx.save(); ctx.translate(250, 250); ctx.strokeStyle = color; ctx.lineWidth = 4; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(50, 50, 0, 100); ctx.quadraticCurveTo(-50, 50, 0, 0); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.restore(); }
    function drawPattern2(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 6; const corners = [[0, 0], [500, 0], [500, 500], [0, 500]]; const controls = [[150, 250], [250, 150], [350, 250], [250, 350]]; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(corners[i][0], corners[i][1]); ctx.quadraticCurveTo(controls[i][0], controls[i][1], 250, 250); ctx.stroke(); } ctx.restore(); }
    function drawPattern3(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 8; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(0, i * 50 + 25); for (let j = 0; j < 500; j++) { ctx.lineTo(j, i * 50 + 25 + Math.sin(j / 30) * 20); } ctx.stroke(); } ctx.restore(); }
    function drawPattern4(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; const step = 100; for (let x = 0; x < 500; x += step) { for (let y = 0; y < 500; y += step) { ctx.save(); ctx.translate(x + step / 2, y + step / 2); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(step / 2, step / 2); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, step / 4, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } } ctx.restore(); }
    function drawPattern5(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; for (let x = 50; x < 500; x += 100) { for (let y = 50; y < 500; y += 100) { ctx.save(); ctx.translate(x, y); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 25); ctx.stroke(); } ctx.restore(); } } ctx.restore(); }
    function drawPattern6(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 10; ctx.globalAlpha = 0.6; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(i * 50, 0); ctx.lineTo(i * 50, 500); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * 50); ctx.lineTo(500, i * 50); ctx.stroke(); } ctx.restore(); }
    function drawPattern7(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 3; const corners = [[50, 50], [450, 50], [450, 450], [50, 450]]; const rotations = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]; corners.forEach((corner, i) => { ctx.save(); ctx.translate(corner[0], corner[1]); ctx.rotate(rotations[i]); ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI / 2); ctx.stroke(); ctx.restore(); }); ctx.restore(); }
    function drawPattern8(ctx, color) { ctx.save(); ctx.translate(250, 250); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -150); ctx.quadraticCurveTo(150, 0, 0, 150); ctx.quadraticCurveTo(-150, 0, 0, -150); ctx.closePath(); ctx.stroke(); ctx.restore(); }
    function drawPattern9(ctx, color) { ctx.save(); ctx.translate(250, 250); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 200); ctx.stroke(); } for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 100); ctx.arc(0, 100, 15, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
    function drawPattern10(ctx, color) { ctx.save(); ctx.translate(250, 250); ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -200); ctx.lineTo(200, 0); ctx.lineTo(0, 200); ctx.lineTo(-200, 0); ctx.closePath(); ctx.stroke(); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -200); ctx.quadraticCurveTo(50, -150, 0, -100); ctx.quadraticCurveTo(-50, -150, 0, -200); ctx.stroke(); } ctx.restore(); }
    function drawPattern11(ctx, color) { ctx.save(); ctx.translate(250, 250); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.arc(0, 100, 50, 0, Math.PI * 2); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    function drawPattern12(ctx, color) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 8; const padding = 50; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(padding, padding); ctx.lineTo(500 - padding, 500 - padding); ctx.stroke(); ctx.beginPath(); ctx.moveTo(500 - padding, padding); ctx.lineTo(padding, 500 - padding); ctx.stroke(); } ctx.restore(); }

});
