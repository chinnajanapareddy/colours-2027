import * as T from 'three'
import { disposeGroup } from './kit'

/** Retain depth as well as color. The moving rides still pass behind foreground
 * trees and stalls without repainting the whole park on every animation tick. */
export class ParkPass {
  private target: T.WebGLRenderTarget
  private background = new T.Scene()
  private valid = false

  constructor(private renderer: T.WebGLRenderer) {
    const depth = new T.DepthTexture(1, 1, T.UnsignedIntType)
    this.target = new T.WebGLRenderTarget(1, 1, {
      samples: Math.min(renderer.capabilities.maxSamples, 4), depthTexture: depth,
      minFilter: T.NearestFilter, magFilter: T.NearestFilter,
    })
    const copy = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { image: { value: this.target.texture }, depth: { value: depth } },
      vertexShader: `
        varying vec2 pos;
        void main(){
          pos = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        varying vec2 pos;
        uniform sampler2D image;
        uniform sampler2D depth;
        void main(){
          gl_FragColor = texture2D(image, pos);
          gl_FragDepth = texture2D(depth, pos).x;
        }`,
    }))
    copy.frustumCulled = false
    this.background.add(copy)
  }

  draw(park: T.Scene, animated: T.Scene, camera: T.Camera, changed: boolean, moving: boolean) {
    const renderer = this.renderer
    renderer.autoClear = true
    if (moving) {
      this.valid = false
      renderer.render(park, camera)
    } else {
      if (!this.valid || changed) {
        const { width, height } = renderer.domElement
        this.target.setSize(width, height)
        renderer.setRenderTarget(this.target)
        renderer.render(park, camera)
        renderer.setRenderTarget(null)
        this.valid = true
      }
      renderer.render(this.background, camera)
    }
    renderer.autoClear = false
    renderer.render(animated, camera)
  }

  dispose() {
    this.target.dispose()
    disposeGroup(this.background)
    this.renderer.dispose()
  }
}