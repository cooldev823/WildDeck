import { PerspectiveCamera, WebGLRenderTarget, LinearFilter, RGBAFormat, OrthographicCamera } from 'three'
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

const WIDTH = 1024;
const HEIGHT = 1024;

export class PdfExport {
    scene
    renderer
    labelRenderer
    constructor(scene, renderer) {
        this.scene = scene;
        this.renderer = renderer;

        // Make sure the renderer preserves the drawing buffer
        if (!this.renderer.getContext().preserveDrawingBuffer) {
            console.warn('Renderer should preserve drawing buffer for exports');
        }

        this.renderTarget = new WebGLRenderTarget(WIDTH, HEIGHT, {
            minFilter: LinearFilter,
            magFilter: LinearFilter,
            format: RGBAFormat
        });
        this.cameras = []
        this.setupCameras();

        // Add CSS2D renderer
        this.labelRenderer = new CSS2DRenderer();
        this.labelRenderer.setSize(WIDTH, HEIGHT);
        this.labelRenderer.domElement.style.position = 'absolute';
        this.labelRenderer.domElement.style.top = '0';
        this.labelRenderer.domElement.style.pointerEvents = 'none';
        // Hide the label renderer element but keep it in DOM
        this.labelRenderer.domElement.style.visibility = 'hidden';
        document.body.appendChild(this.labelRenderer.domElement);
    }


    setupCameras() {
        // Camera setup
        const directions = [
            { pos: [7, 0, 0], lookAt: [0, 0, 0] }, // Right
            { pos: [-7, 0, 0], lookAt: [0, 0, 0] }, // Left
            { pos: [0, 7, 0], lookAt: [0, 0, 0] }, // Top
            { pos: [0, -7, 0], lookAt: [0, 0, 0] }, // Bottom
            { pos: [0, 0, 7], lookAt: [0, 0, 0] }, // Front
            { pos: [0, 0, -7], lookAt: [0, 0, 0] } // Back
        ];

        directions.forEach((dir) => {
            // OrthographicCamera parameters: left, right, top, bottom, near, far
            const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
            camera.position.set(...dir.pos);
            camera.lookAt(...dir.lookAt);
            this.cameras.push(camera);
        });
    }

    async exportImage(camera, index) {
        console.log('Starting export for camera', index);

        // Make sure the renderer is using the correct size
        this.renderer.setSize(WIDTH, HEIGHT);

        // Render 3D scene to render target
        const currentRenderTarget = this.renderer.getRenderTarget();
        this.renderer.setRenderTarget(this.renderTarget);
        this.renderer.clear();  // Clear the render target
        this.renderer.render(this.scene, camera);

        // Get the pixel data from the render target
        const buffer = new Uint8Array(WIDTH * HEIGHT * 4);
        this.renderer.readRenderTargetPixels(this.renderTarget, 0, 0, WIDTH, HEIGHT, buffer);

        // Restore original render target
        this.renderer.setRenderTarget(currentRenderTarget);

        // Create a canvas to convert the buffer to an image
        const canvas = document.createElement('canvas');
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        const context = canvas.getContext('2d');
        const imageData = context.createImageData(WIDTH, HEIGHT);

        // Check if buffer contains any non-zero values
        let hasData = false;
        for (let i = 0; i < buffer.length; i++) {
            if (buffer[i] !== 0) {
                hasData = true;
                break;
            }
        }
        console.log('Buffer has data:', hasData);

        // Flip the image vertically and copy buffer data
        for (let y = 0; y < HEIGHT; y++) {
            for (let x = 0; x < WIDTH; x++) {
                const src = (y * WIDTH + x) * 4;
                const dst = ((HEIGHT - y - 1) * WIDTH + x) * 4;
                imageData.data[dst] = buffer[src];         // R
                imageData.data[dst + 1] = buffer[src + 1]; // G
                imageData.data[dst + 2] = buffer[src + 2]; // B
                imageData.data[dst + 3] = 255;            // A - Force full opacity
            }
        }

        context.putImageData(imageData, 0, 0);

        // Debug: Draw a border to verify canvas size
        context.strokeStyle = 'red';
        context.lineWidth = 2;
        context.strokeRect(0, 0, WIDTH, HEIGHT);

        // Render labels
        this.labelRenderer.render(this.scene, camera);

        // Instead of downloading, return the canvas promise
        return new Promise((resolve, reject) => {
            html2canvas(this.labelRenderer.domElement, {
                backgroundColor: null,
                logging: true,
                scale: 1
            }).then(labelCanvas => {
                console.log('Labels rendered, combining images');
                context.drawImage(labelCanvas, 0, 0);
                resolve(canvas);
            }).catch(error => {
                console.error('Error rendering labels:', error);
                reject(error);
            });
        });
    }

    async exportImageHandler() {
        console.log('Export handler called, current state:', this._isExporting);

        if (this._isExporting) {
            console.log('Export already in progress, skipping');
            return;
        }

        this._isExporting = true;
        console.log('Starting export process');

        try {
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 10; // margin in mm
            const imageSize = pageWidth - (2 * margin);

            for (let i = 0; i < this.cameras.length; i++) {
                console.log(`Exporting camera ${i}`);
                await new Promise(resolve => setTimeout(resolve, 1000));

                const canvas = await this.exportImage(this.cameras[i], i);
                const imageData = canvas.toDataURL('image/png');

                // Add new page if not first image
                if (i > 0) {
                    pdf.addPage();
                }

                // Add camera view label
                const viewLabels = ['Right View', 'Left View', 'Top View', 'Bottom View', 'Front View', 'Back View'];
                pdf.setFontSize(16);
                pdf.text(viewLabels[i], pageWidth / 2, margin, { align: 'center' });

                // Add image centered on page
                pdf.addImage(
                    imageData,
                    'PNG',
                    margin,
                    margin + 10,
                    imageSize,
                    imageSize
                );
            }

            // Save the PDF
            pdf.save('3d_model_views.pdf');
        } finally {
            this._isExporting = false;
            console.log('Export process completed');
        }
    }
}