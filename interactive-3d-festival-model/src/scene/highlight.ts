import * as T from 'three'
import type { Point, Site } from '../venue'
import { pi, type Lighting } from './kit'

export function marker(site: Site, lights: Lighting, stall: boolean) {
  const group = new T.Group()
  const w = site.width + (stall ? 2.5 : 7), d = site.depth + 6
  group.position.set(site.x, 0, site.z)
  group.rotation.y = site.yaw
  const aura = new T.Mesh(new T.CylinderGeometry(w * .69, w * .69, site.height * 1.26, 28, 1, true), new T.ShaderMaterial({
    uniforms: { time: lights.time },
    vertexShader: `varying vec2 coord;
      void main(){
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 coord;
      uniform float time;
      void main(){
        float power = pow(1. - coord.y, 2.2) * (.125 + .04 * sin(time * 3.5));
        gl_FragColor = vec4(1., .68, .13, power);
      }`,
    blending: T.AdditiveBlending, transparent: true, side: T.DoubleSide, depthWrite: false,
  }))
  aura.position.y = site.height * .63
  aura.scale.z = d / w
  group.add(aura)
  const material = new T.MeshBasicMaterial({ color: 0xffe787, transparent: true, depthWrite: false, opacity: .95 })
  const thickness = stall ? .68 : 1.34
  for (const dir of [-1, 1]) {
    const border = new T.Mesh(new T.BoxGeometry(w, thickness, thickness), material)
    border.position.set(0, 1, dir * d / 2)
    const side = new T.Mesh(new T.BoxGeometry(thickness, thickness, d), material)
    side.position.set(dir * w / 2, 1, 0)
    group.add(border, side)
  }
  return group
}

export function animatedRoute(points: Point[], lights: Lighting, zoom: T.IUniform<number>) {
  const route = new T.Group()
  const spline = new T.CurvePath<T.Vector3>()
  let last: T.Vector3 | null = null
  for (const [x,z] of points) {
    const p = new T.Vector3(x, 3.5, z)
    if (last && p.distanceTo(last) > .001) spline.add(new T.LineCurve3(last, p))
    last = p
  }
  const length = spline.getLength()
  const trail = new T.Mesh(new T.TubeGeometry(spline, Math.ceil(length / 2), 1, 8, false), new T.ShaderMaterial({
    uniforms: { time: lights.time, scale: zoom, lengthOfWalk: { value: length } },
    vertexShader: `
      varying float d;
      varying float edge;
      uniform float lengthOfWalk;
      uniform float scale;
      void main() {
        d = uv.x * lengthOfWalk * clamp(scale, .55, 2.);
        edge = abs(dot(normalize(normalMatrix * normal), vec3(0., 0., 1.)));
        float r = max(1.9, 4.5 / scale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * (r - 1.), 1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying float d;
      varying float edge;
      void main() {
        float step = fract(d / 24. - time * .88);
        vec3 color = mix(vec3(.39,.09,.16), vec3(.96,.72,.24), smoothstep(.38,.67, edge));
        if (step < .43 && edge > .62) color = vec3(1.,1.,.9);
        gl_FragColor = vec4(color, 1.);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  }))
  trail.renderOrder = 10
  route.add(trail)
  for (const [x,z] of [points[0], points[points.length-1]]) {
    const spot = new T.Mesh(new T.RingGeometry(5.5, 9, 24), new T.MeshBasicMaterial({ color: 0xfff8ce, transparent: true, depthTest: false, depthWrite: false }))
    spot.position.set(x, 3.5, z)
    spot.rotation.x = -pi/2
    spot.renderOrder = 11
    route.add(spot)
  }
  return route
}