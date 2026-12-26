import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.dynamicTexture';
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';
import { Scene } from '@babylonjs/core/scene';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
// Register WebGPU post-process shaders before SSAO constructs its passes.
import '@babylonjs/core/ShadersWGSL/ssao2.fragment';
import '@babylonjs/core/ShadersWGSL/ssaoCombine.fragment';
import '@babylonjs/core/ShadersWGSL/pass.fragment';
import '@babylonjs/core/ShadersWGSL/postprocess.vertex';
import '@babylonjs/core/ShadersWGSL/particles.fragment';
import '@babylonjs/core/ShadersWGSL/particles.vertex';
import '@babylonjs/core/ShadersWGSL/sharpen.fragment';
import '@babylonjs/core/ShadersWGSL/extractHighlights.fragment';
import '@babylonjs/core/ShadersWGSL/kernelBlur.vertex';
import '@babylonjs/core/ShadersWGSL/kernelBlur.fragment';
import '@babylonjs/core/ShadersWGSL/bloomMerge.fragment';
import '@babylonjs/core/ShadersWGSL/imageProcessing.fragment';
import '@babylonjs/core/ShadersWGSL/fxaa.vertex';
import '@babylonjs/core/ShadersWGSL/fxaa.fragment';
import '@babylonjs/core/ShadersWGSL/rgbdDecode.fragment';
import '@babylonjs/core/ShadersWGSL/shadowMap.fragment';
import '@babylonjs/core/ShadersWGSL/shadowMap.vertex';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { makeTerrain } from '../world/terrain';
import { makeMaterials } from '../world/materials';
import { buildLandscape } from '../world/landscape';
import { makeAtmosphere } from '../world/atmosphere';
import { Player } from '../player/controller';
import { makeEnvironmentMap } from './environmentMap';
import type { Settings } from '../systems/settings';
import { heightAt } from '../world/elevation';
import { SnowAccumulation } from '../world/accumulation';
import { PerformanceMonitor } from './performance';

export class Renderer {
  private pipeline: DefaultRenderingPipeline;
  private ao: SSAO2RenderingPipeline | null = null;
  readonly accumulation: SnowAccumulation;
  readonly metrics = new PerformanceMonitor();
  private graphicsKey = '';
  readonly scene: Scene;
  readonly player: Player;
  readonly atmosphere: ReturnType<typeof makeAtmosphere>;
  readonly landscape: ReturnType<typeof buildLandscape>;
  readonly engine: WebGPUEngine;
  readonly terrain: Mesh;
  readonly headlamp: SpotLight;
  constructor(engine: WebGPUEngine, settings: Settings, progress: (s: string) => void) {
    this.engine = engine;
    this.scene = new Scene(engine);
    const scene = this.scene;
    scene.autoClear = true;
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.05;
    scene.imageProcessingConfiguration.contrast = 1.12;
    progress('Generating alpine materials');
    const materials = makeMaterials(scene);
    makeEnvironmentMap(scene);
    this.atmosphere = makeAtmosphere(scene);
    progress('Sculpting the glacial valley');
    this.terrain = makeTerrain(scene); this.terrain.material = materials.snow;
    this.terrain.receiveShadows = true; this.terrain.isPickable = false;
    progress('Placing forest and rescue infrastructure');
    this.landscape = buildLandscape(scene, materials);
    for (const mesh of this.landscape.casters) this.atmosphere.shadow.addShadowCaster(mesh, false);
    this.player = new Player(scene, settings);
    this.headlamp = new SpotLight('headlamp', Vector3.Zero(), Vector3.Forward(), .85, 18, scene);
    this.headlamp.parent = this.player.camera; this.headlamp.diffuse = new Color3(.78, .87, 1);
    this.headlamp.intensity = 35; this.headlamp.setEnabled(false);
    this.accumulation = new SnowAccumulation(scene, materials.snow);
    if (SSAO2RenderingPipeline.IsSupported) {
      this.ao = new SSAO2RenderingPipeline('contact shading', scene, { ssaoRatio: .75, blurRatio: 1 }, [this.player.camera]);
      this.ao.samples = 16; this.ao.radius = .8; this.ao.maxZ = 90; this.ao.totalStrength = .8;
    }
    this.pipeline = new DefaultRenderingPipeline('field imaging', true, scene, [this.player.camera]);
    this.pipeline.samples = 1;
    this.pipeline.fxaaEnabled = true;
    this.pipeline.bloomThreshold = .9; this.pipeline.bloomWeight = .13;
    this.pipeline.bloomKernel = 64; this.pipeline.bloomScale = .5;
    this.pipeline.sharpen.edgeAmount = .22;
    this.pipeline.imageProcessingEnabled = true;
    this.applySettings(settings);
  }
  static async create(canvas: HTMLCanvasElement, settings: Settings, progress: (s: string) => void) {
    progress('Creating WebGPU device');
    const engine = new WebGPUEngine(canvas, { antialias: true, powerPreference: 'high-performance' });
    try {
      await engine.initAsync();
      const device = (engine as unknown as { _device?: EventTarget })._device;
      device?.addEventListener('uncapturederror', event => {
        const error = (event as Event & { error?: { message?: string } }).error;
        engine.stopRenderLoop();
        window.dispatchEvent(new CustomEvent('whiteout-gpu-error', { detail: error?.message || 'WebGPU reported a rendering error.' }));
      }, { once: true });
      const renderer = new Renderer(engine, settings, progress);
      window.addEventListener('resize', () => engine.resize());
      return renderer;
    } catch (e) { engine.dispose(); throw e; }
  }
  applySettings(s: Settings) {
    const key = s.quality + '/' + s.effects;
    if (key === this.graphicsKey) return;
    this.graphicsKey = key;
    this.engine.setHardwareScalingLevel(s.quality === 'cinematic' ? .87 : 1);
    this.pipeline.bloomEnabled = s.effects;
    this.pipeline.fxaaEnabled = s.effects;
    this.pipeline.sharpenEnabled = s.effects;
    const manager = this.scene.postProcessRenderPipelineManager;
    if (this.ao) {
      if (s.effects) manager.attachCamerasToRenderPipeline('contact shading', this.player.camera);
      else manager.detachCamerasFromRenderPipeline('contact shading', this.player.camera);
    }
  }
  updateObjects(opened: string[], dt: number) {
    for (const [id, door] of Object.entries(this.landscape.doors)) {
      const target = opened.includes(id) ? -Math.PI * .47 : 0;
      door.rotation.y += (target - door.rotation.y) * (1 - Math.exp(-dt * 7));
    }
    const light = this.scene.getLightByName('Research Station lamp');
    if (light) light.intensity = opened.includes('light-switch') ? .05 : .65;
  }
  preview(t: number) {
    const x = 10 + Math.sin(t * .05) * 1.5, z = -51;
    this.player.preview(new Vector3(x, heightAt(x, z) + 2.5, z), new Vector3(-15, 14, 145));
  }
  dispose() { this.scene.dispose(); this.engine.dispose(); }
}
