/**
 * Remote Desktop Agent Module
 * Captures screen and handles remote control commands
 * Runs on police station devices
 * 
 * Author: Matrix Agent
 * Version: 1.0
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

const execAsync = promisify(exec);

class RemoteDesktopAgent {
    constructor(socket, config) {
        this.socket = socket;
        this.config = config;
        this.activeSession = null;
        this.captureInterval = null;
        this.quality = 'high';
        this.fps = 10; // Frames per second
        this.frameNumber = 0;
        this.setupEventHandlers();
    }

    /**
     * Setup event handlers for remote desktop
     */
    setupEventHandlers() {
        // Access request from cyber cell
        this.socket.on('rd:access-requested', async (data) => {
            await this.handleAccessRequest(data);
        });

        // Execute remote control command
        this.socket.on('rd:execute-command', async (data) => {
            await this.executeCommand(data);
        });

        // Quality change request
        this.socket.on('rd:change-quality', async (data) => {
            this.changeQuality(data.quality);
        });

        // Session ended
        this.socket.on('rd:session-ended', (data) => {
            this.stopScreenCapture();
        });

        // WebRTC signaling
        this.socket.on('rd:webrtc-offer', async (data) => {
            await this.handleWebRTCOffer(data);
        });

        // Clipboard update
        this.socket.on('rd:clipboard-update', async (data) => {
            await this.updateClipboard(data);
        });
    }

    /**
     * Handle access request
     */
    async handleAccessRequest(data) {
        const { sessionId, requestedBy, reason, duration } = data;

        console.log(`[RemoteDesktop] Access requested by ${requestedBy}`);
        console.log(`[RemoteDesktop] Reason: ${reason}`);

        // Auto-approve for cyber cell (can add manual approval logic here)
        this.activeSession = {
            sessionId,
            requestedBy,
            startedAt: new Date(),
            status: 'active'
        };

        // Start screen capture
        await this.startScreenCapture(sessionId);

        // Notify server that session is ready
        this.socket.emit('rd:session-started', {
            sessionId,
            resolution: await this.getScreenResolution(),
            status: 'active'
        });
    }

    /**
     * Start capturing screen
     */
    async startScreenCapture(sessionId) {
        if (this.captureInterval) {
            clearInterval(this.captureInterval);
        }

        this.frameNumber = 0;
        const captureDelay = 1000 / this.fps;

        this.captureInterval = setInterval(async () => {
            try {
                const frame = await this.captureScreen();
                this.frameNumber++;

                // Send frame to server
                this.socket.emit('rd:screen-frame', {
                    sessionId,
                    frame,
                    frameNumber: this.frameNumber,
                    timestamp: Date.now(),
                    resolution: await this.getScreenResolution()
                });
            } catch (error) {
                console.error('[RemoteDesktop] Screen capture error:', error);
            }
        }, captureDelay);

        console.log(`[RemoteDesktop] Screen capture started at ${this.fps} FPS`);
    }

    /**
     * Stop screen capture
     */
    stopScreenCapture() {
        if (this.captureInterval) {
            clearInterval(this.captureInterval);
            this.captureInterval = null;
            console.log('[RemoteDesktop] Screen capture stopped');
        }
        this.activeSession = null;
    }

    /**
     * Capture screen screenshot
     */
    async captureScreen() {
        const platform = os.platform();
        
        try {
            if (platform === 'win32') {
                return await this.captureScreenWindows();
            } else if (platform === 'linux') {
                return await this.captureScreenLinux();
            } else if (platform === 'darwin') {
                return await this.captureScreenMacOS();
            } else {
                throw new Error(`Unsupported platform: ${platform}`);
            }
        } catch (error) {
            console.error('[RemoteDesktop] Screen capture failed:', error);
            throw error;
        }
    }

    /**
     * Capture screen on Windows
     */
    async captureScreenWindows() {
        const tempFile = path.join(os.tmpdir(), `screen_${Date.now()}.png`);
        
        // Using PowerShell to capture screen
        const psScript = `
            Add-Type -AssemblyName System.Windows.Forms,System.Drawing
            $screens = [Windows.Forms.Screen]::AllScreens
            $top = ($screens.Bounds.Top | Measure-Object -Minimum).Minimum
            $left = ($screens.Bounds.Left | Measure-Object -Minimum).Minimum
            $width = ($screens.Bounds.Right | Measure-Object -Maximum).Maximum
            $height = ($screens.Bounds.Bottom | Measure-Object -Maximum).Maximum
            $bounds = [Drawing.Rectangle]::FromLTRB($left, $top, $width, $height)
            $bmp = New-Object System.Drawing.Bitmap ([int]$bounds.width), ([int]$bounds.height)
            $graphics = [Drawing.Graphics]::FromImage($bmp)
            $graphics.CopyFromScreen($bounds.Location, [Drawing.Point]::Empty, $bounds.size)
            $bmp.Save('${tempFile.replace(/\\/g, '\\\\')}', [System.Drawing.Imaging.ImageFormat]::Png)
            $graphics.Dispose()
            $bmp.Dispose()
        `;

        await execAsync(`powershell -Command "${psScript.replace(/\n/g, ' ')}"`);
        
        // Read and convert to base64
        const imageBuffer = await fs.readFile(tempFile);
        const base64Image = imageBuffer.toString('base64');
        
        // Clean up temp file
        await fs.unlink(tempFile).catch(() => {});
        
        return base64Image;
    }

    /**
     * Capture screen on Linux
     */
    async captureScreenLinux() {
        const tempFile = path.join(os.tmpdir(), `screen_${Date.now()}.png`);
        
        // Try different screen capture tools
        try {
            // Try scrot first
            await execAsync(`scrot ${tempFile}`);
        } catch (error) {
            try {
                // Try import (ImageMagick)
                await execAsync(`import -window root ${tempFile}`);
            } catch (error2) {
                try {
                    // Try gnome-screenshot
                    await execAsync(`gnome-screenshot -f ${tempFile}`);
                } catch (error3) {
                    throw new Error('No screen capture tool available (tried scrot, import, gnome-screenshot)');
                }
            }
        }
        
        // Read and convert to base64
        const imageBuffer = await fs.readFile(tempFile);
        const base64Image = imageBuffer.toString('base64');
        
        // Clean up temp file
        await fs.unlink(tempFile).catch(() => {});
        
        return base64Image;
    }

    /**
     * Capture screen on macOS
     */
    async captureScreenMacOS() {
        const tempFile = path.join(os.tmpdir(), `screen_${Date.now()}.png`);
        
        // Use screencapture command
        await execAsync(`screencapture -x ${tempFile}`);
        
        // Read and convert to base64
        const imageBuffer = await fs.readFile(tempFile);
        const base64Image = imageBuffer.toString('base64');
        
        // Clean up temp file
        await fs.unlink(tempFile).catch(() => {});
        
        return base64Image;
    }

    /**
     * Get screen resolution
     */
    async getScreenResolution() {
        const platform = os.platform();
        
        try {
            if (platform === 'win32') {
                const { stdout } = await execAsync('wmic path Win32_VideoController get CurrentHorizontalResolution,CurrentVerticalResolution /format:value');
                const match = stdout.match(/CurrentHorizontalResolution=(\d+)[\s\S]*CurrentVerticalResolution=(\d+)/);
                if (match) {
                    return { width: parseInt(match[1]), height: parseInt(match[2]) };
                }
            } else if (platform === 'linux') {
                const { stdout } = await execAsync('xdpyinfo | grep dimensions');
                const match = stdout.match(/dimensions:\s+(\d+)x(\d+)/);
                if (match) {
                    return { width: parseInt(match[1]), height: parseInt(match[2]) };
                }
            } else if (platform === 'darwin') {
                const { stdout } = await execAsync('system_profiler SPDisplaysDataType | grep Resolution');
                const match = stdout.match(/(\d+)\s*x\s*(\d+)/);
                if (match) {
                    return { width: parseInt(match[1]), height: parseInt(match[2]) };
                }
            }
        } catch (error) {
            console.error('[RemoteDesktop] Failed to get screen resolution:', error);
        }
        
        return { width: 1920, height: 1080 }; // Default fallback
    }

    /**
     * Execute remote control command
     */
    async executeCommand(data) {
        const { command, sessionId } = data;
        
        if (!this.activeSession || this.activeSession.sessionId !== sessionId) {
            console.error('[RemoteDesktop] Invalid session for command execution');
            return;
        }

        try {
            switch (command.type) {
                case 'mouse-move':
                    await this.moveMouse(command.x, command.y);
                    break;
                
                case 'mouse-click':
                    await this.mouseClick(command.button, command.x, command.y);
                    break;
                
                case 'mouse-scroll':
                    await this.mouseScroll(command.deltaX, command.deltaY);
                    break;
                
                case 'keyboard-type':
                    await this.typeText(command.text);
                    break;
                
                case 'keyboard-press':
                    await this.pressKey(command.key, command.modifiers);
                    break;
                
                default:
                    console.error('[RemoteDesktop] Unknown command type:', command.type);
            }
        } catch (error) {
            console.error('[RemoteDesktop] Command execution failed:', error);
        }
    }

    /**
     * Move mouse cursor
     */
    async moveMouse(x, y) {
        const platform = os.platform();
        
        if (platform === 'win32') {
            // Windows: Use PowerShell with Add-Type
            const psScript = `
                Add-Type -AssemblyName System.Windows.Forms
                [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${x}, ${y})
            `;
            await execAsync(`powershell -Command "${psScript.replace(/\n/g, ' ')}"`);
        } else if (platform === 'linux') {
            // Linux: Use xdotool
            await execAsync(`xdotool mousemove ${x} ${y}`);
        } else if (platform === 'darwin') {
            // macOS: Use cliclick
            await execAsync(`cliclick m:${x},${y}`);
        }
    }

    /**
     * Perform mouse click
     */
    async mouseClick(button, x, y) {
        const platform = os.platform();
        
        // Move mouse first
        await this.moveMouse(x, y);
        
        if (platform === 'win32') {
            const psScript = `
                Add-Type -AssemblyName System.Windows.Forms
                [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(${x}, ${y})
                $sig = '[DllImport("user32.dll",CharSet=CharSet.Auto,CallingConvention=CallingConvention.StdCall)] public static extern void mouse_event(long dwFlags, long dx, long dy, long cButtons, long dwExtraInfo);'
                $SendMouseClick = Add-Type -memberDefinition $sig -name "Win32MouseEventNew" -namespace Win32Functions -passThru
                $SendMouseClick::mouse_event(0x00000002, 0, 0, 0, 0)
                $SendMouseClick::mouse_event(0x00000004, 0, 0, 0, 0)
            `;
            await execAsync(`powershell -Command "${psScript.replace(/\n/g, ' ')}"`);
        } else if (platform === 'linux') {
            const buttonMap = { left: 1, middle: 2, right: 3 };
            await execAsync(`xdotool click ${buttonMap[button] || 1}`);
        } else if (platform === 'darwin') {
            await execAsync(`cliclick c:${x},${y}`);
        }
    }

    /**
     * Perform mouse scroll
     */
    async mouseScroll(deltaX, deltaY) {
        const platform = os.platform();
        
        if (platform === 'linux') {
            const direction = deltaY > 0 ? 'down' : 'up';
            const amount = Math.abs(deltaY);
            await execAsync(`xdotool click --repeat ${amount} --delay 10 ${direction === 'up' ? 4 : 5}`);
        } else if (platform === 'darwin') {
            await execAsync(`cliclick w:${deltaY}`);
        }
        // Windows scrolling would require more complex PowerShell script
    }

    /**
     * Type text
     */
    async typeText(text) {
        const platform = os.platform();
        
        // Escape special characters
        const escapedText = text.replace(/['"\\]/g, '\\$&');
        
        if (platform === 'win32') {
            // Windows: Use PowerShell with SendKeys
            const psScript = `
                Add-Type -AssemblyName System.Windows.Forms
                [System.Windows.Forms.SendKeys]::SendWait('${escapedText}')
            `;
            await execAsync(`powershell -Command "${psScript.replace(/\n/g, ' ')}"`);
        } else if (platform === 'linux') {
            await execAsync(`xdotool type "${escapedText}"`);
        } else if (platform === 'darwin') {
            await execAsync(`cliclick t:"${escapedText}"`);
        }
    }

    /**
     * Press key with modifiers
     */
    async pressKey(key, modifiers = []) {
        const platform = os.platform();
        
        if (platform === 'linux') {
            const modStr = modifiers.length > 0 ? modifiers.join('+') + '+' : '';
            await execAsync(`xdotool key ${modStr}${key}`);
        } else if (platform === 'darwin') {
            // Map modifiers for cliclick
            const modMap = { ctrl: 'cmd', alt: 'alt', shift: 'shift' };
            const modStr = modifiers.map(m => modMap[m] || m).join(',');
            await execAsync(`cliclick kp:${key} ${modStr ? 'kd:' + modStr : ''}`);
        }
        // Windows would require more complex key simulation
    }

    /**
     * Handle WebRTC offer for peer-to-peer connection
     */
    async handleWebRTCOffer(data) {
        // WebRTC would be implemented client-side in browser
        // This is a placeholder for future WebRTC implementation
        console.log('[RemoteDesktop] WebRTC offer received (not yet implemented)');
    }

    /**
     * Update clipboard content
     */
    async updateClipboard(data) {
        const { clipboardData } = data;
        const platform = os.platform();
        
        try {
            if (platform === 'win32') {
                // Windows: Set clipboard using PowerShell
                const psScript = `Set-Clipboard -Value "${clipboardData.replace(/"/g, '`"')}"`;
                await execAsync(`powershell -Command "${psScript}"`);
            } else if (platform === 'linux') {
                // Linux: Use xclip
                await execAsync(`echo "${clipboardData}" | xclip -selection clipboard`);
            } else if (platform === 'darwin') {
                // macOS: Use pbcopy
                await execAsync(`echo "${clipboardData}" | pbcopy`);
            }
            
            console.log('[RemoteDesktop] Clipboard updated');
        } catch (error) {
            console.error('[RemoteDesktop] Failed to update clipboard:', error);
        }
    }

    /**
     * Change quality settings
     */
    changeQuality(quality) {
        const qualitySettings = {
            low: { fps: 5, compression: 'high' },
            medium: { fps: 10, compression: 'medium' },
            high: { fps: 15, compression: 'low' },
            ultra: { fps: 30, compression: 'none' }
        };

        const settings = qualitySettings[quality];
        if (settings) {
            this.quality = quality;
            this.fps = settings.fps;
            
            // Restart capture with new FPS
            if (this.activeSession) {
                this.stopScreenCapture();
                this.startScreenCapture(this.activeSession.sessionId);
            }
            
            console.log(`[RemoteDesktop] Quality changed to ${quality} (${this.fps} FPS)`);
        }
    }

    /**
     * Check if tools are available
     */
    async checkAvailableTools() {
        const platform = os.platform();
        const tools = [];
        
        if (platform === 'linux') {
            // Check for screen capture tools
            for (const tool of ['scrot', 'import', 'gnome-screenshot']) {
                try {
                    await execAsync(`which ${tool}`);
                    tools.push(tool);
                } catch (error) {
                    // Tool not available
                }
            }
            
            // Check for control tools
            try {
                await execAsync('which xdotool');
                tools.push('xdotool');
            } catch (error) {
                console.warn('[RemoteDesktop] xdotool not available - remote control disabled');
            }
        } else if (platform === 'darwin') {
            // Check for cliclick on macOS
            try {
                await execAsync('which cliclick');
                tools.push('cliclick');
            } catch (error) {
                console.warn('[RemoteDesktop] cliclick not available - install with: brew install cliclick');
            }
        }
        
        return tools;
    }
}

module.exports = RemoteDesktopAgent;
