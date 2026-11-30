import { describe, expect, it, vi } from 'vitest'
import { drawImage, RendererContext } from '../src/engine/renderer'
import { defaults } from '../src/state/defaults'

describe('drawImage curve lookup textures', () => {
  it('uploads float curves with nearest filtering for explicit shader interpolation', () => {
    const texImage2D = vi.fn()
    const location = {} as WebGLUniformLocation
    const gl = {
      TEXTURE0: 33984,
      TEXTURE_2D: 3553,
      TEXTURE_WRAP_S: 10242,
      TEXTURE_WRAP_T: 10243,
      TEXTURE_MIN_FILTER: 10241,
      TEXTURE_MAG_FILTER: 10240,
      CLAMP_TO_EDGE: 33071,
      LINEAR: 9729,
      NEAREST: 9728,
      R8: 33321,
      R32F: 33326,
      RED: 6403,
      FLOAT: 5126,
      UNSIGNED_BYTE: 5121,
      TRIANGLES: 4,
      UNSIGNED_SHORT: 5123,
      activeTexture: vi.fn(),
      createTexture: vi.fn(() => null),
      bindTexture: vi.fn(),
      texParameteri: vi.fn(),
      texImage2D,
      uniform1i: vi.fn(),
      uniform1f: vi.fn(),
      uniform3f: vi.fn(),
      useProgram: vi.fn(),
      bindVertexArray: vi.fn(),
      drawElements: vi.fn(),
    } as unknown as WebGL2RenderingContext

    const renderer: RendererContext = {
      canvas: document.createElement('canvas'),
      gl,
      program: {} as WebGLProgram,
      vao: {} as WebGLVertexArrayObject,
      uniforms: {
        image: location,
        cropX: location,
        cropY: location,
        cropWidth: location,
        cropHeight: location,
        cropAngle: location,
        cropRotate90: location,
        cropFlipH: location,
        cropFlipV: location,
        temperature: location,
        tint: location,
        exposure: location,
        contrast: location,
        highlights: location,
        shadows: location,
        whites: location,
        blacks: location,
        saturation: location,
        vibrance: location,
        curveMaster: location,
        curveRed: location,
        curveGreen: location,
        curveBlue: location,
        hasCurveRed: location,
        hasCurveGreen: location,
        hasCurveBlue: location,
        gradingShadows: location,
        gradingMidtones: location,
        gradingHighlights: location,
        gradingBlending: location,
        gradingBalance: location,
        lut3d: location,
        hasLut: location,
        lutIntensity: location,
        vignetteAmount: location,
        vignetteMidpoint: location,
      },
      imageWidth: 0,
      imageHeight: 0,
      lutTexture: null,
    }

    drawImage(
      renderer,
      defaults.basic,
      defaults.curves,
      defaults.grading,
      defaults.lut,
      defaults.effects,
      defaults.crop
    )

    expect(texImage2D).toHaveBeenNthCalledWith(
      1,
      gl.TEXTURE_2D,
      0,
      gl.R32F,
      256,
      1,
      0,
      gl.RED,
      gl.FLOAT,
      expect.any(Float32Array)
    )
    expect(gl.texParameteri).toHaveBeenCalledWith(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.NEAREST
    )
    expect(gl.texParameteri).toHaveBeenCalledWith(
      gl.TEXTURE_2D,
      gl.TEXTURE_MAG_FILTER,
      gl.NEAREST
    )
  })
})
