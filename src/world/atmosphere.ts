import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/sceneUboDeclaration';
import '@babylonjs/core/ShadersWGSL/ShadersInclude/meshUboDeclaration';
import vertex from '../shaders/sky.vertex.wgsl?raw';
import fragment from '../shaders/sky.fragment.wgsl?raw';
import { weatherAt, clamp, localMinutes } from '../systems/model';

export function makeAtmosphere(scene: Scene) {
  ShaderStore.ShadersStoreWGSL['whiteoutSkyVertexShader'] = vertex;
  ShaderStore.ShadersStoreWGSL['whiteoutSkyFragmentShader'] = fragment;
  const skyMat = new ShaderMaterial('atmosphere', scene, { vertex: 'whiteoutSky', fragment: 'whiteoutSky' }, {
    attributes: ['position'], uniforms: ['clock', 'storm', 'daylight', 'sunDirection'],
    uniformBuffers: ['Scene', 'Mesh'], shaderLanguage: ShaderLanguage.WGSL
  });
  skyMat.backFaceCulling = false; skyMat.disableDepthWrite = true;
  const sky = MeshBuilder.CreateSphere('sky dome', { diameter: 6000, segments: 24 }, scene);
  sky.material = skyMat; sky.infiniteDistance = true; sky.isPickable = false;
  sky.renderingGroupId = 0;
  const ambient = new HemisphericLight('sky illumination', new Vector3(0, 1, 0), scene);
  ambient.diffuse = new Color3(.66, .79, 1); ambient.groundColor = new Color3(.23, .29, .36);
  const sun = new DirectionalLight('low Himalayan sun', new Vector3(.48, -.40, -.76), scene);
  sun.shadowMinZ = 1; sun.shadowMaxZ = 750;
  sun.autoCalcShadowZBounds = false; sun.autoUpdateExtends = false;
  sun.orthoLeft = -100; sun.orthoRight = 100; sun.orthoTop = 100; sun.orthoBottom = -100;
  const shadow = new ShadowGenerator(2048, sun);
  shadow.usePercentageCloserFiltering = true; shadow.filteringQuality = ShadowGenerator.QUALITY_HIGH;
  shadow.bias = .0004; shadow.normalBias = .035;
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.clearColor = new Color4(.57, .67, .73, 1);
  const snowTexture = new DynamicTexture('snowflake', 64, scene, false);
  const ctx = snowTexture.getContext();
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  gradient.addColorStop(0, 'rgba(255,255,255,1)'); gradient.addColorStop(.3, 'rgba(255,255,255,.8)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.clearRect(0, 0, 64, 64); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64); snowTexture.update();
  const snow = new ParticleSystem('wind driven snow', 18000, scene);
  snow.particleTexture = snowTexture; snow.emitter = new Vector3(0, 0, 0);
  snow.minEmitBox = new Vector3(-19, -4, -19); snow.maxEmitBox = new Vector3(19, 15, 19);
  snow.minSize = .022; snow.maxSize = .085; snow.minLifeTime = 1.2; snow.maxLifeTime = 2.3;
  snow.minEmitPower = .5; snow.maxEmitPower = 1.4; snow.updateSpeed = .016;
  snow.color1 = new Color4(.88, .94, 1, .8); snow.color2 = new Color4(1, 1, 1, .95);
  snow.colorDead = new Color4(.9, .95, 1, 0);
  snow.direction1 = new Vector3(1.8, -2.3, -.2); snow.direction2 = new Vector3(3.4, -.7, .7);
  snow.gravity = new Vector3(.4, -.8, 0); snow.start();
  function update(t: number, eye: Vector3, active: boolean) {
    const w = weatherAt(t);
    const phase = (localMinutes(t) - 360) / 1440 * Math.PI * 2;
    const daylight = clamp(Math.sin(phase) * 2.1 + .1, .08, 1);
    const sd = new Vector3(-.55 * Math.cos(phase), Math.max(.07, Math.sin(phase) * .65), .76).normalize();
    skyMat.setFloat('clock', t); skyMat.setFloat('storm', w.snow); skyMat.setFloat('daylight', daylight);
    skyMat.setVector3('sunDirection', sd);
    sun.direction = sd.scale(-1);
    sun.position = eye.add(sd.scale(330));
    sun.intensity = (2.2 - w.snow * 1.25) * daylight;
    sun.diffuse = Color3.Lerp(new Color3(1, .70, .43), new Color3(1, .94, .82), clamp(sd.y * 2, 0, 1));
    ambient.intensity = (.7 - .16 * w.snow) * (.2 + .8 * daylight);
    scene.fogColor = Color3.Lerp(new Color3(.20, .27, .35), new Color3(.65, .74, .80), daylight);
    scene.fogDensity = .0007 + Math.pow(w.snow, 3) * .006;
    (snow.emitter as Vector3).copyFrom(eye);
    snow.emitRate = active ? 600 + w.snow * 6300 : 850;
    snow.direction1.x = 1 + w.wind * 5; snow.direction2.x = 2 + w.wind * 7;
    return w;
  }
  return { update, shadow, skyMat, dispose: () => { snow.dispose(); snowTexture.dispose(); skyMat.dispose(); sky.dispose(); shadow.dispose(); } };
}
