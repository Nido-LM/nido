import * as T from 'three'

/**
 * L'encreur : trace à la plume le contour de tout ce qui se détache du fond, comme sur un celluloïd.
 * Il lit la profondeur de l'image ; un grand écart entre deux points voisins est un bord.
 */
export class Encreur {
  private cible = new T.WebGLRenderTarget(4, 4, { samples: 4, type: T.HalfFloatType, depthTexture: new T.DepthTexture(4, 4) })
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { image: { value: this.cible.texture }, fond: { value: this.cible.depthTexture }, pas: { value: new T.Vector2() } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D image; uniform highp sampler2D fond; uniform vec2 pas;
      float d(vec2 o){ return texture2D(fond, v + o * pas).r * 140.0; }
      void main(){
        vec4 c = texture2D(image, v); float m = d(vec2(0.));
        float a = max(d(vec2(1., 0.)) + d(vec2(-1., 0.)) - 2. * m, d(vec2(0., 1.)) + d(vec2(0., -1.)) - 2. * m);
        a = max(a, max(d(vec2(.7, .7)) + d(vec2(-.7, -.7)) - 2. * m, d(vec2(-.7, .7)) + d(vec2(.7, -.7)) - 2. * m));
        gl_FragColor = vec4(mix(c.rgb, vec3(.035, .012, .03), smoothstep(.16, .4, a) * .88 * step(.99, c.a)), 1.);
        #include <colorspace_fragment>
      }`,
  }))
  private scene = new T.Scene().add(this.quad)
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  constructor() { this.quad.frustumCulled = false }
  tailler(R: T.WebGLRenderer) {
    const t = R.getDrawingBufferSize(new T.Vector2()), e = Math.max(1, R.getPixelRatio() * 0.8)
    this.cible.setSize(t.x, t.y)
    this.quad.material.uniforms.pas.value.set(e / t.x, e / t.y)
  }
  rendre(R: T.WebGLRenderer, S: T.Scene, C: T.Camera) { R.setRenderTarget(this.cible); R.render(S, C); R.setRenderTarget(null); R.render(this.scene, this.cam) }
  vider() { this.cible.depthTexture?.dispose(); this.cible.dispose(); this.quad.geometry.dispose(); this.quad.material.dispose() }
}
