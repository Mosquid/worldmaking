import * as THREE from 'three';

// An "infinite" flat ground: one large plane that follows the player on XZ.
// The grid lines come from world-space coordinates in the shader, so the
// ground looks static while the mesh moves. Fog hides the far edge.
export function createGround(size = 400) {
  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        baseColor: { value: new THREE.Color('#4b6a2c') },
        lineColor: { value: new THREE.Color('#44612a') },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 baseColor;
      uniform vec3 lineColor;
      varying vec3 vWorld;
      float gridLine(vec2 p, float cell, float width) {
        vec2 g = abs(fract(p / cell - 0.5) - 0.5) / fwidth(p / cell);
        return 1.0 - min(min(g.x, g.y) / width, 1.0);
      }
      void main() {
        float minor = gridLine(vWorld.xz, 1.0, 1.0) * 0.35;
        float major = gridLine(vWorld.xz, 10.0, 1.5);
        vec3 color = mix(baseColor, lineColor, max(minor, major));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.rotation.x = -Math.PI / 2;

  return {
    mesh,
    follow(target) {
      mesh.position.x = target.x;
      mesh.position.z = target.z;
    },
  };
}
