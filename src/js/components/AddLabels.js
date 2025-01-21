import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { MeshBasicMaterial, DoubleSide, Mesh } from 'three';
import LoaderManager from '@/js/managers/LoaderManager'

export class AddLabels {
    scene
    meshes
    constructor(scene, meshes) {
        this.scene = scene;
        this.meshes = meshes;
    }

    createLabel(text, x, y, z) {
        this.font = LoaderManager.assets[`helvetiker_regular`].font

        const geometry = new TextGeometry(text, {
            font: this.font,
            size: 0.1,
            height: 0.01,
            curveSegments: 12,
            bevelEnabled: true,
            bevelThickness: 0.001,
            bevelSize: 0.008,
            bevelOffset: 0,
            bevelSegments: 5
        });

        geometry.computeBoundingBox();
        geometry.center();

        const material = new MeshBasicMaterial({
            color: 0x00ff00,
            side: DoubleSide
        });

        const textMesh = new Mesh(geometry, material);
        textMesh.position.set(x, y, z);

        textMesh.isLabel = true;
        textMesh.renderOrder = 2;
        this.meshes.add(textMesh);
        return textMesh;
    }
}