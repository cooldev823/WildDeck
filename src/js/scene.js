import {
  Color,
  WebGLRenderer,
  Scene,
  AxesHelper,
  Raycaster,
  Vector2,
  Box3,
  Vector3,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Line,
  BufferGeometry,
  Group,
  Spherical,
  MeshStandardMaterial,
  WebGLRenderTarget,
  PerspectiveCamera,
  Mesh,
  ShapeGeometry,
  MeshBasicMaterial,
  DoubleSide
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import svg from '../assets/table.svg'
import Stats from 'stats-js'
import LoaderManager from '@/js/managers/LoaderManager'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/Addons.js';
import GUI from 'lil-gui'
import { Camera } from './components/camera'
import { Light } from './components/lights'
import ExportGltf from './managers/ExportGltf'
import { PdfExport } from './managers/PdfExport'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { AddLabels } from './components/AddLabels'



export default class MainScene {
  canvas
  renderer
  scene
  camera
  controls
  stats
  width
  height
  scene1
  compass
  dir
  sph

  constructor() {
    this.canvas = document.querySelector('.scene')
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dir = new Vector3();
    this.sph = new Spherical();
    this.init();
  }

  init = async () => {
    // Preload assets before initiating the scene
    const assets = [
      {
        name: 'model1',
        gltf: './assets/Table1.glb',
      },
      {
        name: 'tableTexture',
        texture: './assets/table-texture.jpg',
      },
      {
        name: 'helvetiker_regular',
        font: './assets/helvetiker_regular.typeface.json',
      }
    ]

    await LoaderManager.load(assets)
    this.meshes = new Group()
    this.setScene();
    this.setupLabelRenderer();
    this.setRender()
    this.camera = new Camera(this.scene);
    this.light = new Light(this.scene);
    this.addLabels = new AddLabels(this.scene, this.meshes);
    this.modelSetUp();

    this.pdfExport = new PdfExport(this.scene, this.renderer);
    this.exportGltf = new ExportGltf();
    // setupSky(this.scene);
    this.setControls()
    this.setRaycaster()
    // this.setAxesHelper();
    this.handleResize()
    this.events()
    this.addSvg()

    const exportPdf = document.getElementById('exportPdf')
    exportPdf.replaceWith(exportPdf.cloneNode(true));
    const newExportPdf = document.getElementById('exportPdf');

    newExportPdf.addEventListener('click', () => {
      this.pdfExport.exportImageHandler();
    });

    const exportGltf = document.getElementById('exportGltf')
    exportGltf.replaceWith(exportGltf.cloneNode(true));
    const newExportGltf = document.getElementById('exportGltf');

    newExportGltf.addEventListener('click', () => {
      this.exportGltf.export(this.meshes);
    });
    this.compass = document.getElementById('compass')
    this.scene.add(this.meshes)
  }

  setRender() {
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
    })
    this.renderer.setPixelRatio(window.devicePixelRatio)
  }

  setScene() {
    this.scene = new Scene();
    this.scene.background = new Color(0xffffff);
  }

  setControls() {
    this.controls = new OrbitControls(this.camera.camera, this.renderer.domElement)
  }

  modelSetUp() {
    this.scene1 = LoaderManager.assets[`model1`].gltf.scene
    console.log("scene1", this.scene1)
    this.scene.add(this.scene1)
    this.scene1.renderOrder = 1;
    this.meshes.add(this.scene1)
    this.scene1.traverse((child) => {
      if (child.isMesh || child.isLine) {
        if (child.isMesh) {
          child.visible = false;
        }
        const material = new MeshStandardMaterial({
          map: LoaderManager.assets[`tableTexture`].texture,
        });
        child.material = material;
        this.calMeasure(child)
      }
    });
  }

  setupLabelRenderer() {
    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(this.width, this.height);
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.top = '0';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    document.body.appendChild(this.labelRenderer.domElement);
  }

  addSvg() {
    const loader = new SVGLoader();
    loader.load(svg, (data) => {
      const paths = data.paths;
      const group = new Group();

      for (let i = 0; i < paths.length; i++) {
        const path = paths[i];
        const material = new LineBasicMaterial({
          color: path.color || 0xffffff,
          linewidth: 1
        });

        path.subPaths.forEach((subPath) => {
          const points = subPath.getPoints();
          const geometry = new BufferGeometry().setFromPoints(points);
          const line = new Line(geometry, material);
          group.add(line);
        });
      }
      const bbox = new Box3().setFromObject(group);
      const center = bbox.getCenter(new Vector3());
      group.position.sub(center);
      group.scale.set(0.1, 0.1, 0.1);
      group.position.set(0, 0, 0);
      this.scene.add(group);
    });
  }

  calMeasure(model) {
    if (model.isMesh || model.isLine) {
      console.log("Processing model:", model.name);

      // Check if geometry has valid positions
      if (!model.geometry || !model.geometry.attributes.position) {
        console.warn(`Model ${model.name} has invalid geometry`);
        return;
      }

      try {
        // Only create edges geometry for meshes, not for lines
        if (model.isMesh) {
          const edgesGeometry = new EdgesGeometry(model.geometry);

          // Verify edges geometry was created successfully
          if (!edgesGeometry.attributes.position) {
            console.warn(`Failed to create edges for ${model.name}`);
            return;
          }

          const randomColor = 0xff0000;
          const edgesMaterial = new LineBasicMaterial({ color: randomColor });
          const edges = new LineSegments(edgesGeometry, edgesMaterial);

          model.parent.add(edges);
          edges.matrix.copy(model.matrix);
          edges.matrixAutoUpdate = false;
        }

        // Compute bounding box for both meshes and lines
        const bbox = new Box3();
        model.geometry.computeBoundingBox();
        bbox.copy(model.geometry.boundingBox).applyMatrix4(model.matrixWorld);

        const dimensions = new Vector3();
        bbox.getSize(dimensions);

        // Only proceed with label creation if we have valid dimensions
        if (!isNaN(dimensions.x) && !isNaN(dimensions.y) && !isNaN(dimensions.z)) {
          const middleZ = (bbox.max.z + bbox.min.z) / 2;
          const middleY = (bbox.max.y + bbox.min.y) / 2;
          const middleX = (bbox.max.x + bbox.min.x) / 2;

          // Rest of the label creation logic
          if (model.name === "length") {
            const sizeZ = bbox.max.z - bbox.min.z;
            console.log("LengthZ:", sizeZ);
            this.addLabels.createLabel(`Length: ${sizeZ.toFixed(2)}`, middleX, middleY, middleZ);
          }

          if (model.name === "width") {
            const sizeX = bbox.max.x - bbox.min.x;
            console.log("WidthX:", sizeX);
            this.addLabels.createLabel(`Width: ${sizeX.toFixed(2)}`, middleX, middleY, middleZ);
          }

          if (model.name === "height") {
            const sizeY = bbox.max.y - bbox.min.y;
            console.log("HeightY:", sizeY);
            this.addLabels.createLabel(`Height: ${sizeY.toFixed(2)}`, middleX, middleY, middleZ);
          }

          const depthLineGeometry = new BufferGeometry().setFromPoints([
            new Vector3(bbox.min.x - 0.2, bbox.min.y, bbox.min.z),
            new Vector3(bbox.min.x - 0.2, bbox.min.y, bbox.max.z)
          ]);
          const depthLine = new Line(
            depthLineGeometry,
            new LineBasicMaterial({ color: 0x0000ff }) // Blue for depth
          );
          // model.add(depthLine);
        } else {
          console.warn(`Invalid dimensions for model ${model.name}`);
        }
      } catch (error) {
        console.error(`Error processing model ${model.name}:`, error);
      }
    }
  }

  exportImage = (camera, index) => {
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(this.scene, camera);
    this.renderer.setRenderTarget(null);

    // Get the pixel data from the render target
    const buffer = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(renderTarget, 0, 0, size, size, buffer);

    // Create a canvas to convert the buffer to an image
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    const imageData = context.createImageData(size, size);

    // Flip the image vertically
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const src = (y * size + x) * 4;
        const dst = ((size - y - 1) * size + x) * 4;
        imageData.data[dst] = buffer[src];
        imageData.data[dst + 1] = buffer[src + 1];
        imageData.data[dst + 2] = buffer[src + 2];
        imageData.data[dst + 3] = buffer[src + 3];
      }
    }

    context.putImageData(imageData, 0, 0);

    // Convert the canvas to a data URL and download it
    const link = document.createElement('a');
    link.href = canvas.toDataURL();
    link.download = `camera_${index}.png`;
    link.click();
  }

  takeScreenshot() {
    if (!this.renderer || !this.scene || !this.camera?.camera) {
      console.error('Scene not fully initialized for screenshot')
      return
    }

    try {
      this.renderer.render(this.scene, this.camera.camera)
      const link = document.createElement('a')
      let name = `table`
      link.download = `${name}.png`
      link.href = this.canvas.toDataURL()
      link.click()
    } catch (error) {
      console.error('Error taking screenshot:', error)
    }
  }

  setAxesHelper() {
    const axesHelper = new AxesHelper(3)
    this.scene.add(axesHelper)
  }

  setGUI() {
    const gui = new GUI()
  }

  events() {
    window.addEventListener('resize', this.handleResize, { passive: true })
    this.draw(0)
  }

  draw = (time) => {
    // Update all text meshes to face the camera
    this.scene.traverse((object) => {
      if (object.isLabel) {
        object.quaternion.copy(this.camera.camera.quaternion);
      }
    });

    this.renderer.render(this.scene, this.camera.camera)
    this.raf = window.requestAnimationFrame(this.draw)
    this.labelRenderer.render(this.scene, this.camera.camera)

    // Update compass direction
    if (this.camera?.camera && this.compass) {
      this.camera.camera.getWorldDirection(this.dir)
      this.sph.setFromVector3(this.dir)
      this.compass.style.transform = `rotate(${this.sph.theta * (180 / Math.PI)}deg)`;
    }
  }

  handleResize = () => {
    this.width = window.innerWidth
    this.height = window.innerHeight
    this.renderer.setSize(this.width, this.height)
    this.labelRenderer.setSize(this.width, this.height)
    this.pdfExport.renderTarget.setSize(this.width, this.height)

    // Update camera
    this.camera.camera.aspect = this.width / this.height
    this.camera.camera.updateProjectionMatrix()
    this.renderer.setSize(this.width, this.height)
    this.labelRenderer.setSize(this.width, this.height)
  }

  setRaycaster() {
    this.ray = new Raycaster()
    this.mouse = new Vector2()
  }
}
