import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const STEP = 1.06;
const SAPPHIRE_BLOCKS = new Set(['0,0,0', '-1,1,1', '1,-1,1', '1,1,-1']);
const TITANIUM_BLOCKS = new Set(['-1,-1,1', '0,1,1', '1,0,1', '-1,0,0', '1,1,0', '0,-1,-1', '-1,1,-1']);

export function LusionHero3D() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 580;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0d0f14');

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0, 10.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTex = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    scene.environment = envTex;

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
    keyLight.position.set(6, 8, 9);
    scene.add(keyLight);

    const sapphireLight = new THREE.PointLight(0x0d6efd, 20, 22);
    sapphireLight.position.set(-4.5, -2.5, 4.5);
    scene.add(sapphireLight);

    const cyanRim = new THREE.PointLight(0x38bdf8, 14, 20);
    cyanRim.position.set(5.2, 3.2, 3.5);
    scene.add(cyanRim);

    const sculptureGroup = new THREE.Group();
    sculptureGroup.rotation.set(-0.38, -0.55, 0);
    scene.add(sculptureGroup);

    const blockGeometry = new RoundedBoxGeometry(0.92, 0.92, 0.92, 4, 0.11);
    const graphite = new THREE.MeshPhysicalMaterial({
      color: '#151822', metalness: 0.78, roughness: 0.26, clearcoat: 0.25,
      envMapIntensity: 1.35,
    });
    const titanium = new THREE.MeshPhysicalMaterial({
      color: '#dde6f4', metalness: 0.94, roughness: 0.15, clearcoat: 0.7,
      envMapIntensity: 1.5,
    });
    const sapphire = new THREE.MeshPhysicalMaterial({
      color: '#0d5bff', metalness: 0.22, roughness: 0.07, clearcoat: 1.0,
      emissive: '#082a80', emissiveIntensity: 0.28, envMapIntensity: 1.5,
    });

    const blocks = [];
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const coordinate = x + ',' + y + ',' + z;
          const material = SAPPHIRE_BLOCKS.has(coordinate)
            ? sapphire : TITANIUM_BLOCKS.has(coordinate) ? titanium : graphite;
          const mesh = new THREE.Mesh(blockGeometry, material);
          mesh.position.set(x * STEP, y * STEP, z * STEP);
          sculptureGroup.add(mesh);
          blocks.push({ mesh, x, y, z, phase: x * 1.7 + y * 2.3 + z * 1.1 });
        }
      }
    }

    // A single, faint drafting frame gives the dark stage a measured depth.
    const frameBox = new THREE.BoxGeometry(3.75, 3.75, 3.75);
    const frameGeometry = new THREE.EdgesGeometry(frameBox);
    frameBox.dispose();
    const frameMaterial = new THREE.LineBasicMaterial({
      color: '#94a3b8', transparent: true, opacity: 0.12, depthWrite: false,
    });
    const frame = new THREE.LineSegments(frameGeometry, frameMaterial);
    sculptureGroup.add(frame);

    const targetMouse = new THREE.Vector2();
    const smoothMouse = new THREE.Vector2();
    let expansion = 0;
    let expansionVelocity = 0;
    let pulse = 0;
    let releaseAt = 0;
    let rafId = 0;
    const clock = new THREE.Clock();

    const onPointerMove = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      targetMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      targetMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };
    const onPointerLeave = () => targetMouse.set(0, 0);
    const onClick = () => {
      if (reduce) return;
      releaseAt = clock.getElapsedTime() + 0.65;
      pulse = 1;
    };
    const onKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick();
      }
    };
    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (reduce) renderer.render(scene, camera);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('click', onClick);
    container.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      smoothMouse.lerp(targetMouse, 1 - Math.exp(-4.5 * dt));

      // Damped spring: a short exploded blueprint pose, then a precise return.
      const target = t < releaseAt ? 1 : 0;
      expansionVelocity += (target - expansion) * 95 * dt;
      expansionVelocity *= Math.exp(-13 * dt);
      expansion += expansionVelocity * dt;
      pulse *= Math.exp(-4.5 * dt);
      sapphire.emissiveIntensity = 0.28 + pulse * 0.7;

      sculptureGroup.rotation.y = -0.55 + t * 0.09 + smoothMouse.x * 0.24;
      sculptureGroup.rotation.x = -0.38 - smoothMouse.y * 0.16 + Math.sin(t * 0.35) * 0.035;
      for (const block of blocks) {
        const breath = Math.sin(t * 0.75 + block.phase) * 0.014;
        const spacing = STEP * (1 + expansion * 0.58 + breath);
        block.mesh.position.set(block.x * spacing, block.y * spacing, block.z * spacing);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    if (reduce) renderer.render(scene, camera);
    else animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('click', onClick);
      container.removeEventListener('keydown', onKeyDown);
      blockGeometry.dispose();
      graphite.dispose();
      titanium.dispose();
      sapphire.dispose();
      frameGeometry.dispose();
      frameMaterial.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="relative h-full w-full cursor-pointer"
      role="button"
      tabIndex={0}
      aria-label="TMV Labs kinetic 3D monolith"
    />
  );
}
