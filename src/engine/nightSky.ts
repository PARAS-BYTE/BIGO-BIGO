import type * as ThreeTypes from 'three';
import type { ThreeModule } from '../lib/cdnLibs';
import { createSunsetSky } from './daySky';
import { createAsteroidField, createDeepSpaceStars, createStarSpriteTexture } from './threeUtils';

/** The same settled night palette and space details used after the universe transition. */
export function createNightSky(THREE: ThreeModule, aspect: number): {
  group: ThreeTypes.Group;
  textures: ThreeTypes.Texture[];
  update: (elapsed: number, width: number, height: number) => void;
} {
  const group = new THREE.Group();
  const sunset = createSunsetSky(THREE);
  sunset.material.uniforms.uProgress.value = 1;
  sunset.mesh.renderOrder = -1000;
  group.add(sunset.mesh);

  const sprite = createStarSpriteTexture(THREE);
  const farStars = createDeepSpaceStars(THREE, aspect < 0.85 ? 250 : 390, { x: 64, y: 38, z: 28 }, sprite, 0.2);
  farStars.position.z = -17;
  const nearStars = createDeepSpaceStars(THREE, aspect < 0.85 ? 65 : 100, { x: 39, y: 25, z: 15 }, sprite, 0.31);
  nearStars.position.z = -5;
  group.add(farStars, nearStars);

  const rockLight = new THREE.HemisphereLight(0xf0bd78, 0x241723, 1.1);
  const asteroids = createAsteroidField(THREE, aspect);
  asteroids.children.forEach((rock, i) => {
    const material = (rock as ThreeTypes.Mesh).material as ThreeTypes.MeshStandardMaterial;
    material.opacity = i % 2 ? 0.32 : 0.43;
  });
  group.add(rockLight, asteroids);

  return {
    group,
    textures: [sprite],
    update: (elapsed, width, height) => {
      sunset.material.uniforms.uTime.value = elapsed;
      sunset.material.uniforms.uResolution.value.set(width, height);
      farStars.rotation.y = elapsed * 0.002;
      nearStars.rotation.y = -elapsed * 0.003;
      asteroids.children.forEach((rock, i) => {
        rock.rotation.y = elapsed * (0.025 + i * 0.003);
        rock.position.y = rock.userData.baseY + Math.sin(elapsed * 0.2 + rock.userData.phase) * 0.08;
      });
    },
  };
}
