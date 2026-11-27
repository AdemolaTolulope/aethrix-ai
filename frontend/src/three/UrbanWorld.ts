/**
 * SPATIA — imperative Three.js urban world.
 *
 * A hand-authored Lagos street block used for spatial demonstration and for
 * navigating a live capture's relational scene. Deliberately built with plain
 * Three.js (no framework) so it can be embedded in any page, measured for
 * frame time, and disabled entirely for reduced-motion users.
 *
 * Nothing here claims metric accuracy: all geometry is authored or derived from
 * screen-space relations, and the UI labels it accordingly.
 */
import * as THREE from 'three';

export interface UrbanWorldOptions {
  container: HTMLElement;
  reducedMotion?: boolean;
  onSelect?: (name: string | null) => void;
}

export type LayerId = 'ground' | 'structures' | 'hazards' | 'dynamic' | 'labels';

interface Disposable {
  object: THREE.Object3D;
  update?: (time: number) => void;
}

const COLOURS = {
  void: 0x07111f,
  road: 0x33475d,
  pavement: 0x3d5872,
  marking: 0xf4f8fc,
  building: 0x1e3450,
  edge: 0x4b79a0,
  cyan: 0x13d6e8,
  mint: 0x20c997,
  amber: 0xf4a261,
  rose: 0xef476f,
  violet: 0x9b8cff,
};

export class UrbanWorld {
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private clock = new THREE.Clock();
  private frame = 0;
  private group = new THREE.Group();
  private layerGroups: Record<LayerId, THREE.Group>;
  private dynamicItems: Disposable[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private orbit = { azimuth: -0.5, polar: 0.92, radius: 44, target: new THREE.Vector3(0, 1.2, 0) };
  private dragging = false;
  private last = { x: 0, y: 0 };
  private reducedMotion: boolean;
  private onSelect?: (name: string | null) => void;
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private labelSprites: THREE.Sprite[] = [];

  constructor(private options: UrbanWorldOptions) {
    const { container } = options;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.onSelect = options.onSelect;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setClearColor(COLOURS.void, 0);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      400,
    );

    this.layerGroups = {
      ground: new THREE.Group(),
      structures: new THREE.Group(),
      hazards: new THREE.Group(),
      dynamic: new THREE.Group(),
      labels: new THREE.Group(),
    };
    Object.values(this.layerGroups).forEach((g) => this.group.add(g));
    this.scene.add(this.group);

    this.buildLighting();
    this.buildWorld();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.bindControls(container);

    this.updateCamera();
    this.animate();
  }

  /* ------------------------------------------------------------- lighting */
  private buildLighting() {
    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x0a1a28, 1.55));
    this.scene.add(new THREE.AmbientLight(0x8fb6d6, 0.35));
    const key = new THREE.DirectionalLight(0x8ef0ff, 1.35);
    key.position.set(18, 26, 14);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x20c997, 0.8);
    rim.position.set(-22, 12, -16);
    this.scene.add(rim);
    this.scene.fog = new THREE.FogExp2(0x081522, 0.009);
  }

  /* ---------------------------------------------------------------- world */
  private buildWorld() {
    const ground = this.layerGroups.ground;

    const base = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 160),
      new THREE.MeshStandardMaterial({ color: 0x0b1826, roughness: 1 }),
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.02;
    ground.add(base);

    const grid = new THREE.GridHelper(140, 70, 0x1c3d55, 0x122a3c);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.5;
    grid.position.y = -0.01;
    ground.add(grid);

    // carriageway
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.12, 70),
      new THREE.MeshStandardMaterial({ color: COLOURS.road, roughness: 0.95 }),
    );
    road.position.set(0, 0.02, -8);
    road.userData.name = 'Carriageway (authored geometry)';
    ground.add(road);

    // lane dashes
    const dashMaterial = new THREE.MeshStandardMaterial({ color: 0x8fa9bf, roughness: 0.8 });
    for (let z = -40; z < 26; z += 6) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 3), dashMaterial);
      dash.position.set(0, 0.1, z);
      ground.add(dash);
    }

    // pavements
    [-8.6, 8.6].forEach((x, index) => {
      const pavement = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.22, 70),
        new THREE.MeshStandardMaterial({ color: COLOURS.pavement, roughness: 0.95 }),
      );
      pavement.position.set(x, 0.11, -8);
      pavement.userData.name = index === 0 ? 'Left pavement' : 'Right pavement';
      ground.add(pavement);

      const kerb = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.28, 70),
        new THREE.MeshStandardMaterial({ color: 0x4d6a85, roughness: 0.9 }),
      );
      kerb.position.set(x + (index === 0 ? 2.2 : -2.2), 0.14, -8);
      kerb.userData.name = 'Kerb edge';
      ground.add(kerb);
    });

    // zebra crossing
    for (let i = 0; i < 7; i += 1) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.02, 8.6),
        new THREE.MeshStandardMaterial({ color: COLOURS.marking, roughness: 0.7 }),
      );
      stripe.position.set(-4.2 + i * 1.42, 0.1, 8);
      stripe.userData.name = 'Pedestrian crossing marking (marking only)';
      ground.add(stripe);
    }

    // buildings
    const buildings = [
      { pos: [-15, 4.5, -20], size: [10, 9, 16], name: 'Commerce block' },
      { pos: [14, 3, -24], size: [9, 6, 16], name: 'School wall' },
      { pos: [16.5, 1.6, 2], size: [6, 3.2, 9], name: 'Kiosk row' },
      { pos: [-17, 1.6, 4], size: [7, 3.2, 9], name: 'Market stalls' },
      { pos: [15, 5.5, 20], size: [8, 11, 10], name: 'Office building' },
    ];
    buildings.forEach(({ pos, size, name }) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size[0], size[1], size[2]),
        new THREE.MeshStandardMaterial({ color: COLOURS.building, roughness: 0.85, metalness: 0.08 }),
      );
      mesh.position.set(pos[0], size[1] / 2, pos[2]);
      mesh.userData.name = name;
      this.layerGroups.structures.add(mesh);

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        new THREE.LineBasicMaterial({ color: COLOURS.edge, transparent: true, opacity: 0.9 }),
      );
      edges.position.copy(mesh.position);
      this.layerGroups.structures.add(edges);

      // Lit window grid — deterministic pseudo-random occupancy so the façade
      // reads as inhabited without implying any real building.
      const litMaterial = new THREE.MeshStandardMaterial({
        color: 0x9fe8f5, emissive: 0x13d6e8, emissiveIntensity: 1.4, roughness: 0.35,
      });
      const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x0d1c2c, roughness: 0.75 });
      const columns = Math.max(2, Math.floor(size[0] / 1.5));
      const rows = Math.max(2, Math.floor((size[1] - 1) / 1.5));
      const spacingX = (size[0] * 0.86) / columns;
      const spacingY = (size[1] - 1.2) / rows;
      const seedBase = Math.round(Math.abs(pos[0] * 13 + pos[2] * 7));
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const lit = (seedBase + row * 7 + column * 3) % 5 < 2;
          const panel = new THREE.Mesh(
            new THREE.PlaneGeometry(spacingX * 0.52, spacingY * 0.46),
            lit ? litMaterial : darkMaterial,
          );
          panel.position.set(
            pos[0] - size[0] * 0.43 + spacingX * (column + 0.5),
            1.4 + spacingY * row,
            pos[2] + size[2] / 2 + 0.06,
          );
          this.layerGroups.structures.add(panel);
        }
      }
    });

    // traffic light
    this.buildTrafficLight([6.6, 0, 9]);
    // stairs at a shop entrance
    this.buildStairs([-13.2, 0, -12]);
    // street lamp + bins as obstacles
    this.buildLamp([7.4, 0, -4]);
    this.buildObstacle([-9.8, 0, -9], 'Waste bin on pavement');

    // dynamic actors
    this.buildVehicle([3.2, 0.9, 4], COLOURS.amber, 'Danfo minibus');
    this.buildOkada([-3.6, 0.6, -8]);
    this.buildPedestrian([-7.8, 0, 2]);

    this.addLabel('Zebra marking', [-4.2, 0.9, 8]);
    this.addLabel('Kerb edge', [-6.3, 1.1, 1]);
    this.addLabel('Traffic light — signal unconfirmed', [5.0, 4.9, 9]);
    this.addLabel('Pavement', [-9.4, 1.2, -4]);
  }

  private buildTrafficLight(position: [number, number, number]) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b5168, roughness: 0.7 }),
    );
    pole.position.y = 1.6;
    group.add(pole);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.25, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x122131, roughness: 0.6 }),
    );
    head.position.y = 3.4;
    head.userData.name = 'Traffic light (signal not asserted)';
    group.add(head);

    [0.42, 0, -0.42].forEach((offset, index) => {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 16, 16),
        new THREE.MeshStandardMaterial({
          color: index === 0 ? 0xef476f : index === 1 ? 0xf4a261 : 0x20c997,
          emissive: index === 0 ? 0xef476f : index === 1 ? 0xf4a261 : 0x20c997,
          emissiveIntensity: 0,
          roughness: 0.4,
        }),
      );
      lamp.position.set(0, 3.4 + offset, 0.2);
      group.add(lamp);
    });
    group.position.set(position[0], position[1], position[2]);
    group.userData.name = 'Traffic light — signal state deliberately unset';
    this.layerGroups.hazards.add(group);
  }

  private buildStairs(position: [number, number, number]) {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: 0x9b8cff, roughness: 0.75 });
    for (let i = 0; i < 4; i += 1) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.62), material);
      step.position.set(0, 0.12 + i * 0.24, i * 0.62);
      step.userData.name = `Stair tread ${i + 1}`;
      group.add(step);
    }
    group.position.set(position[0], position[1], position[2]);
    group.userData.name = 'Four steps at shop entrance (authored count)';
    this.layerGroups.hazards.add(group);
  }

  private buildLamp(position: [number, number, number]) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 5.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b5168, roughness: 0.7 }),
    );
    pole.position.y = 2.6;
    group.add(pole);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xcfefff, emissive: 0x13d6e8, emissiveIntensity: 0.85 }),
    );
    head.position.set(0, 5.2, 0);
    group.add(head);
    const light = new THREE.PointLight(0x13d6e8, 14, 22);
    light.position.set(0, 5.1, 0);
    group.add(light);
    group.position.set(position[0], position[1], position[2]);
    group.userData.name = 'Street lamp';
    this.layerGroups.structures.add(group);
  }

  private buildObstacle(position: [number, number, number], name: string) {
    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.32, 0.95, 14),
      new THREE.MeshStandardMaterial({ color: 0xef476f, roughness: 0.85 }),
    );
    bin.position.set(position[0], 0.5, position[2]);
    bin.userData.name = name;
    this.layerGroups.hazards.add(bin);
  }

  private buildVehicle(position: [number, number, number], colour: number, name: string) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.5, 4.6),
      new THREE.MeshStandardMaterial({ color: colour, roughness: 0.55, metalness: 0.15 }),
    );
    body.position.y = 0.85;
    body.userData.name = name;
    group.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 0.85, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.3, metalness: 0.4 }),
    );
    cabin.position.set(0, 1.85, -0.3);
    group.add(cabin);

    const wheelGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16);
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.9 });
    [[-1.0, 0.42, 1.5], [1.0, 0.42, 1.5], [-1.0, 0.42, -1.5], [1.0, 0.42, -1.5]].forEach(([x, y, z]) => {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, y, z);
      group.add(wheel);
    });

    group.position.set(position[0], 0, position[2]);
    group.userData.name = `${name} — position authored, motion not modelled`;
    this.layerGroups.dynamic.add(group);
    this.dynamicItems.push({
      object: group,
      update: (time) => {
        if (this.reducedMotion) return;
        // Gentle idle bob only. No speed or trajectory is implied.
        group.position.y = Math.sin(time * 1.1) * 0.015;
      },
    });
  }

  private buildOkada(position: [number, number, number]) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.6, 1.9),
      new THREE.MeshStandardMaterial({ color: COLOURS.amber, roughness: 0.6 }),
    );
    body.position.y = 0.75;
    group.add(body);
    const rider = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.7, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x13d6e8, roughness: 0.7 }),
    );
    rider.position.set(0, 1.35, 0.1);
    group.add(rider);
    const wheelGeometry = new THREE.TorusGeometry(0.33, 0.09, 10, 18);
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x0a1018 });
    [0.85, -0.85].forEach((z) => {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.position.set(0, 0.36, z);
      group.add(wheel);
    });
    group.position.set(position[0], 0, position[2]);
    group.userData.name = 'Okada motorcycle — authored position';
    this.layerGroups.dynamic.add(group);
  }

  private buildPedestrian(position: [number, number, number]) {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: COLOURS.cyan, roughness: 0.7 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.72, 6, 12), material);
    torso.position.y = 1.15;
    group.add(torso);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xdff7ff, roughness: 0.6 }),
    );
    head.position.y = 1.72;
    group.add(head);
    group.position.set(position[0], 0, position[2]);
    group.userData.name = 'Pedestrian — authored position';
    this.layerGroups.dynamic.add(group);
  }

  /* ---------------------------------------------------------------- labels */
  private addLabel(text: string, position: [number, number, number]) {
    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = 512 * scale;
    canvas.height = 96 * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(7,17,31,0.86)';
    ctx.strokeStyle = 'rgba(19,214,232,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(2, 2, 508, 92, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f4f8fc';
    ctx.font = '700 32px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clipped = text.length > 34 ? `${text.slice(0, 33)}…` : text;
    ctx.fillText(clipped, 256, 50);

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
    );
    sprite.scale.set(8.4, 1.575, 1);
    sprite.position.set(position[0], position[1], position[2]);
    this.layerGroups.labels.add(sprite);
    this.labelSprites.push(sprite);
  }

  /* -------------------------------------------------------------- controls */
  private bindControls(container: HTMLElement) {
    const element = this.renderer.domElement;

    const onPointerDown = (event: PointerEvent) => {
      this.dragging = true;
      this.last = { x: event.clientX, y: event.clientY };
      element.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!this.dragging) return;
      const dx = event.clientX - this.last.x;
      const dy = event.clientY - this.last.y;
      this.last = { x: event.clientX, y: event.clientY };
      this.orbit.azimuth -= dx * 0.006;
      this.orbit.polar = Math.min(1.45, Math.max(0.25, this.orbit.polar - dy * 0.004));
      this.updateCamera();
    };
    const onPointerUp = () => {
      this.dragging = false;
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      this.orbit.radius = Math.min(90, Math.max(9, this.orbit.radius + event.deltaY * 0.03));
      this.updateCamera();
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2) return;
      event.preventDefault();
      const [a, b] = [event.touches[0], event.touches[1]];
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if ((this as any)._pinch) {
        const delta = (this as any)._pinch - distance;
        this.orbit.radius = Math.min(90, Math.max(9, this.orbit.radius + delta * 0.12));
        this.updateCamera();
      }
      (this as any)._pinch = distance;
    };
    const onTouchEnd = () => {
      (this as any)._pinch = null;
    };
    const onClick = (event: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      this.pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.group.children, true);
      const named = hits.find((hit) => hit.object.userData?.name);
      this.onSelect?.(named ? String(named.object.userData.name) : null);
    };

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerUp);
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    element.addEventListener('touchend', onTouchEnd);
    element.addEventListener('click', onClick);

    container.setAttribute('data-spatia-controls', 'drag to orbit · wheel or pinch to zoom · tap to inspect');
  }

  private updateCamera() {
    const { azimuth, polar, radius, target } = this.orbit;
    this.camera.position.set(
      target.x + radius * Math.sin(polar) * Math.sin(azimuth),
      target.y + radius * Math.cos(polar),
      target.z + radius * Math.sin(polar) * Math.cos(azimuth),
    );
    this.camera.lookAt(target);
  }

  /* ------------------------------------------------------------------ API */
  setLayer(id: LayerId, visible: boolean) {
    const group = this.layerGroups[id];
    if (group) group.visible = visible;
  }

  setReducedMotion(value: boolean) {
    this.reducedMotion = value;
  }

  focusObject(nameFragment: string) {
    const target = nameFragment.toLowerCase();
    let found: THREE.Object3D | null = null;
    this.group.traverse((child) => {
      if (found) return;
      const name = String(child.userData?.name ?? '').toLowerCase();
      if (name.includes(target)) found = child;
    });
    if (!found) return false;
    const world = new THREE.Vector3();
    (found as THREE.Object3D).getWorldPosition(world);
    this.orbit.target.copy(world);
    this.orbit.radius = 14;
    this.updateCamera();
    return true;
  }

  frameTime(): number {
    return this.frame;
  }

  private resize() {
    const { container } = this.options;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private animate = () => {
    if (this.disposed) return;
    const requestId = requestAnimationFrame(this.animate);
    (this as any)._raf = requestId;
    const elapsed = this.clock.getElapsedTime();
    this.dynamicItems.forEach((item) => item.update?.(elapsed));
    if (!this.reducedMotion) {
      this.orbit.azimuth += 0.0009;
      this.updateCamera();
    }
    this.renderer.render(this.scene, this.camera);
    this.frame += 1;
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame((this as any)._raf);
    this.resizeObserver.disconnect();
    this.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose?.();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
