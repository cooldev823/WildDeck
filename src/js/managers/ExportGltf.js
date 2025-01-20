import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter'

export default class ExportGltf {
    constructor() {
        this.gltf = new GLTFExporter()
    }

    export(model) {
        this.gltf.parse(model, (gltf) => {
            const blob = new Blob([gltf.arrayBuffer], { type: 'application/octet-stream' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'scene.gltf'
            a.click()
        })
    }
}
