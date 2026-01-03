// ==UserScript==
// @name		Veck.io Aimbot & ESP
// @description		Aimbot and ESP features for veck.io FPS game
// @version		1.1.1
// @match		https://*.veck.io/*
// @icon		https://veck.io/favicon/favicon.ico
// @grant		GM.getValue
// @grant		GM.setValue
// ==/UserScript==
(function() {
    'use strict';

    console.log('[Veck.io Aimbot] Extension loaded');

    // Configuration
    let config = {
        espEnabled: true,
        aimbotEnabled: true,
        espColor: '#00ff00',
        espBoxColor: '#ff0000',
        aimbotFOV: 200,
        aimbotSmoothing: 0.3,
        showFOVCircle: true
    };

    // Game state
    let players = [];
    let localPlayer = null;
    let canvas = null;
    let overlayCanvas = null;
    let ctx = null;

    // Initialize
    async function init() {
        console.log('[Veck.io Aimbot] Initializing...');
        
        // Load saved config
        const savedConfig = await GM.getValue('veckio_config', null);
        if (savedConfig) {
            config = { ...config, ...JSON.parse(savedConfig) };
        }

        // Wait for game canvas
        waitForCanvas();
        
        // Create overlay
        createOverlay();
        
        // Create control panel
        createControlPanel();
        
        // Hook into Unity game
        hookUnityGame();
        
        // Start render loop
        requestAnimationFrame(renderLoop);
        
        console.log('[Veck.io Aimbot] Initialized successfully');
    }

    function waitForCanvas() {
        const checkCanvas = setInterval(() => {
            canvas = document.querySelector('#unity-canvas');
            if (canvas) {
                console.log('[Veck.io Aimbot] Game canvas found');
                clearInterval(checkCanvas);
            }
        }, 1000);
    }

    function createOverlay() {
        // Create overlay canvas
        overlayCanvas = document.createElement('canvas');
        overlayCanvas.id = 'veckio-overlay';
        overlayCanvas.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 9999;
        `;
        
        const container = document.querySelector('#unity-container');
        if (container) {
            container.style.position = 'relative';
            container.appendChild(overlayCanvas);
            
            // Match canvas size
            const resizeObserver = new ResizeObserver(() => {
                if (canvas) {
                    overlayCanvas.width = canvas.width;
                    overlayCanvas.height = canvas.height;
                }
            });
            resizeObserver.observe(container);
            
            ctx = overlayCanvas.getContext('2d');
            console.log('[Veck.io Aimbot] Overlay created');
        }
    }

    function createControlPanel() {
        const panel = document.createElement('div');
        panel.id = 'veckio-control-panel';
        panel.innerHTML = `
            <div style="background: rgba(0, 0, 0, 0.9); color: white; padding: 15px; border-radius: 8px; font-family: Arial; font-size: 12px; min-width: 200px;">
                <h3 style="margin: 0 0 10px 0; font-size: 14px; color: #00ff00;">Veck.io Aimbot & ESP</h3>
                <div style="margin-bottom: 8px;">
                    <label style="display: flex; align-items: center; cursor: pointer;">
                        <input type="checkbox" id="esp-toggle" ${config.espEnabled ? 'checked' : ''} style="margin-right: 8px;">
                        <span>ESP (Wallhack) [G]</span>
                    </label>
                </div>
                <div style="margin-bottom: 8px;">
                    <label style="display: flex; align-items: center; cursor: pointer;">
                        <input type="checkbox" id="aimbot-toggle" ${config.aimbotEnabled ? 'checked' : ''} style="margin-right: 8px;">
                        <span>Aimbot [H]</span>
                    </label>
                </div>
                <div style="margin-bottom: 8px;">
                    <label style="display: flex; align-items: center; cursor: pointer;">
                        <input type="checkbox" id="fov-toggle" ${config.showFOVCircle ? 'checked' : ''} style="margin-right: 8px;">
                        <span>Show FOV Circle</span>
                    </label>
                </div>
                <div style="margin-bottom: 8px;">
                    <label style="display: block; margin-bottom: 4px;">Aimbot FOV: <span id="fov-value">${config.aimbotFOV}</span></label>
                    <input type="range" id="fov-slider" min="50" max="500" value="${config.aimbotFOV}" style="width: 100%;">
                </div>
                <div style="margin-bottom: 8px;">
                    <label style="display: block; margin-bottom: 4px;">Smoothing: <span id="smooth-value">${config.aimbotSmoothing}</span></label>
                    <input type="range" id="smooth-slider" min="0.1" max="1" step="0.1" value="${config.aimbotSmoothing}" style="width: 100%;">
                </div>
                <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #333; font-size: 10px; color: #888;">
                    <div>Players detected: <span id="player-count" style="color: #00ff00;">0</span></div>
                </div>
            </div>
        `;
        panel.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            pointer-events: auto;
        `;
        document.body.appendChild(panel);

        // Event listeners
        document.getElementById('esp-toggle').addEventListener('change', async (e) => {
            config.espEnabled = e.target.checked;
            await saveConfig();
        });

        document.getElementById('aimbot-toggle').addEventListener('change', async (e) => {
            config.aimbotEnabled = e.target.checked;
            await saveConfig();
        });

        document.getElementById('fov-toggle').addEventListener('change', async (e) => {
            config.showFOVCircle = e.target.checked;
            await saveConfig();
        });

        document.getElementById('fov-slider').addEventListener('input', async (e) => {
            config.aimbotFOV = parseInt(e.target.value);
            document.getElementById('fov-value').textContent = config.aimbotFOV;
            await saveConfig();
        });

        document.getElementById('smooth-slider').addEventListener('input', async (e) => {
            config.aimbotSmoothing = parseFloat(e.target.value);
            document.getElementById('smooth-value').textContent = config.aimbotSmoothing;
            await saveConfig();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', async (e) => {
            if (e.key === 'g' || e.key === 'G') {
                e.preventDefault();
                config.espEnabled = !config.espEnabled;
                document.getElementById('esp-toggle').checked = config.espEnabled;
                await saveConfig();
                console.log('[Veck.io Aimbot] ESP:', config.espEnabled ? 'ON' : 'OFF');
            } else if (e.key === 'h' || e.key === 'H') {
                e.preventDefault();
                config.aimbotEnabled = !config.aimbotEnabled;
                document.getElementById('aimbot-toggle').checked = config.aimbotEnabled;
                await saveConfig();
                console.log('[Veck.io Aimbot] Aimbot:', config.aimbotEnabled ? 'ON' : 'OFF');
            }
        });

        console.log('[Veck.io Aimbot] Control panel created');
    }

    async function saveConfig() {
        await GM.setValue('veckio_config', JSON.stringify(config));
    }

    function hookUnityGame() {
        // Hook into Unity's WebGL memory to find player data
        // This is a simplified version - real implementation would need to reverse engineer the game
        console.log('[Veck.io Aimbot] Hooking into Unity game...');
        
        // Simulate player detection for demonstration
        setInterval(() => {
            // In a real implementation, this would read from Unity's memory
            // For now, we'll create mock players for testing
            players = generateMockPlayers();
            updatePlayerCount();
        }, 100);
    }

    function generateMockPlayers() {
        // Mock player data for testing
        // In production, this would come from Unity memory
        const mockPlayers = [];
        const numPlayers = Math.floor(Math.random() * 5) + 2;
        
        for (let i = 0; i < numPlayers; i++) {
            mockPlayers.push({
                id: i,
                name: `Player${i}`,
                position: {
                    x: Math.random() * (overlayCanvas?.width || 800),
                    y: Math.random() * (overlayCanvas?.height || 600),
                    z: Math.random() * 100
                },
                health: Math.random() * 100,
                isEnemy: true,
                distance: Math.random() * 100
            });
        }
        
        return mockPlayers;
    }

    function updatePlayerCount() {
        const countElement = document.getElementById('player-count');
        if (countElement) {
            countElement.textContent = players.length;
        }
    }

    function renderLoop() {
        if (!ctx || !overlayCanvas) {
            requestAnimationFrame(renderLoop);
            return;
        }

        // Clear canvas
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

        // Draw FOV circle
        if (config.showFOVCircle && config.aimbotEnabled) {
            drawFOVCircle();
        }

        // Draw ESP
        if (config.espEnabled) {
            drawESP();
        }

        // Process aimbot
        if (config.aimbotEnabled) {
            processAimbot();
        }

        requestAnimationFrame(renderLoop);
    }

    function drawFOVCircle() {
        const centerX = overlayCanvas.width / 2;
        const centerY = overlayCanvas.height / 2;

        ctx.beginPath();
        ctx.arc(centerX, centerY, config.aimbotFOV, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw crosshair
        ctx.beginPath();
        ctx.moveTo(centerX - 10, centerY);
        ctx.lineTo(centerX + 10, centerY);
        ctx.moveTo(centerX, centerY - 10);
        ctx.lineTo(centerX, centerY + 10);
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    function drawESP() {
        players.forEach(player => {
            if (!player.isEnemy) return;

            const x = player.position.x;
            const y = player.position.y;
            const width = 40;
            const height = 60;

            // Draw box
            ctx.strokeStyle = config.espBoxColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(x - width/2, y - height/2, width, height);

            // Draw health bar
            const healthBarWidth = width;
            const healthBarHeight = 5;
            const healthPercent = player.health / 100;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(x - healthBarWidth/2, y - height/2 - 10, healthBarWidth, healthBarHeight);

            ctx.fillStyle = healthPercent > 0.5 ? '#00ff00' : healthPercent > 0.25 ? '#ffff00' : '#ff0000';
            ctx.fillRect(x - healthBarWidth/2, y - height/2 - 10, healthBarWidth * healthPercent, healthBarHeight);

            // Draw name and distance
            ctx.font = '12px Arial';
            ctx.fillStyle = config.espColor;
            ctx.textAlign = 'center';
            ctx.fillText(player.name, x, y - height/2 - 15);
            ctx.fillText(`${Math.floor(player.distance)}m`, x, y + height/2 + 15);

            // Draw line to player
            ctx.beginPath();
            ctx.moveTo(overlayCanvas.width / 2, overlayCanvas.height);
            ctx.lineTo(x, y);
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
        });
    }

    function processAimbot() {
        const centerX = overlayCanvas.width / 2;
        const centerY = overlayCanvas.height / 2;

        let closestPlayer = null;
        let closestDistance = Infinity;

        // Find closest player within FOV
        players.forEach(player => {
            if (!player.isEnemy) return;

            const dx = player.position.x - centerX;
            const dy = player.position.y - centerY;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < config.aimbotFOV && distance < closestDistance) {
                closestDistance = distance;
                closestPlayer = player;
            }
        });

        // Aim at closest player
        if (closestPlayer) {
            const targetX = closestPlayer.position.x;
            const targetY = closestPlayer.position.y;

            // Draw target indicator
            ctx.beginPath();
            ctx.arc(targetX, targetY, 20, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
            ctx.lineWidth = 3;
            ctx.stroke();

            // In a real implementation, this would move the mouse/camera
            // For Unity games, you'd need to hook into the camera rotation
            console.log(`[Veck.io Aimbot] Targeting ${closestPlayer.name} at distance ${Math.floor(closestDistance)}px`);
        }
    }

    // Start the extension
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
