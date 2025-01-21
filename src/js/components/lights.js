
import {
    DirectionalLight,
    AmbientLight,
    HemisphereLight,
    Color
} from 'three'

export class Light {
    scene
    constructor(scene) {
        this.scene = scene;


        this.leftLight = new DirectionalLight(new Color(1, 1, 1, 1), 2);
        this.leftLight.position.set(-3, 4, 0);
        this.scene.add(this.leftLight);

        // this.rightLight = new DirectionalLight(new Color(1, 1, 1, 1), 2);
        // this.rightLight.position.set(3, 4, 0);
        // this.scene.add(this.rightLight);

        // this.topLight = new DirectionalLight(new Color(1, 1, 1, 1), 2);
        // this.topLight.position.set(0, 4, 3);
        // this.scene.add(this.topLight);


        // this.bottomLight = new DirectionalLight(new Color(1, 1, 1, 1), 2);
        // this.bottomLight.position.set(0, -4, 0);
        // this.scene.add(this.bottomLight);


        // this.mainLight2 = new AmbientLight(new Color(1, 1, 1, 0.5));
        // this.mainLight2.position.set(0, 5, 5)
        // this.scene.add(this.mainLight2);
    }
}