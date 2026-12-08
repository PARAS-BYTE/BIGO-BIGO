import type * as ThreeTypes from 'three';
import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';
import {
  getBirthdayWish,
  getDistributionPlatePositions,
  type PlatePlacement,
} from '../engine/cakeLogic';
import { createCakeSliceOnPlate } from '../engine/cakeGeometry';
import {
  createButtercreamBump,
  createFrostedTier,
  createGanache,
  createPipedBorder,
} from '../engine/cakeSurface';
import {
  createLoopController,
  createManagedRenderer,
  disposeThreeScene,
  type LoopController,
  type ManagedRenderer,
} from '../engine/threeUtils';
import type { ThreeModule } from '../lib/cdnLibs';

function createSoftBokehTex(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, half * 0.14, half, half, half);
  grad.addColorStop(0, 'rgba(255, 248, 232, 0.6)');
  grad.addColorStop(0.65, 'rgba(255, 228, 180, 0.28)');
  grad.addColorStop(1, 'rgba(255, 215, 160, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface PlateNode {
  placement: PlatePlacement;
  group: ThreeTypes.Group;
  tagBtn: HTMLButtonElement;
  landed: boolean;
  visited: boolean;
  escaped: boolean;
}

/**
 * Chapter 5 — CAKE DISTRIBUTION
 * - Camera pulls back to frame the entire round party table.
 * - Remaining cake slices on plates launch out in smooth GSAP arcs and land in a circle
 *   around the table — one per entry in CONFIG.friendsMessages, each with a floating name tag.
 * - Her slice is the biggest, on a golden plate right in front, tagged "Yours, {friendName}".
 * - Tapping any friend's plate/tag opens their message card with a Close button.
 * - Tapping her golden front plate opens a "Happy Birthday!" card that continues to the next chapter.
 */
export function createChapter5Distribution(ctx: ChapterContext): ChapterInstance {
  let managed: ManagedRenderer | null = null;
  let scene: ThreeTypes.Scene | null = null;
  let loop: LoopController | null = null;
  let extraTextures: ThreeTypes.Texture[] = [];
  let activeTimelines: Array<{ kill: () => void }> = [];
  let cleanupListeners: Array<() => void> = [];
  let destroyed = false;

  const init = () => {
    const { THREE, gsap } = ctx.libs;
    const { friendName, myName, friendsMessages } = ctx.config;

    managed = createManagedRenderer(THREE, ctx.canvasHost);
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.026);

    const width = ctx.canvasHost.clientWidth || window.innerWidth;
    const height = ctx.canvasHost.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);
    const isPortrait = aspect < 0.85;

    const camera = new THREE.PerspectiveCamera(46, aspect, 0.1, 100);
    // Start slightly closer (matching Chapter 4 cake view), then pull back to reveal the whole table
    const startCamPos = { x: 0, y: isPortrait ? 3.8 : 3.3, z: isPortrait ? 10.2 : 7.8 };
    const endCamPos = { x: 0, y: isPortrait ? 7.4 : 5.2, z: isPortrait ? 16.8 : 9.6 };
    camera.position.set(startCamPos.x, startCamPos.y, startCamPos.z);
    camera.lookAt(0, 0.25, 0.35);
    managed.resize(camera);

    // 1. Cozy Solar-Space Lighting Rig
    const hemi = new THREE.HemisphereLight(0xf7dcc3, 0x1b1918, 0.92);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe7c7, 1.12);
    key.position.set(4.5, 9.0, 6.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xf4c97a, 0.5);
    rim.position.set(-5.5, 5.0, -4.5);
    scene.add(rim);

    // Warm overhead chandelier glow over the table
    const tableGlow = new THREE.PointLight(0xffcf78, 1.85, 16, 1.3);
    tableGlow.position.set(0, 4.2, 0.8);
    scene.add(tableGlow);

    const bokehTex = createSoftBokehTex(THREE);
    const buttercreamBump = createButtercreamBump(THREE);
    extraTextures = [bokehTex, buttercreamBump];

    // 2. Round Obsidian Party Table (clearcoat surface + inlaid gold rings)
    const tableGroup = new THREE.Group();
    const tableRadius = isPortrait ? 3.1 : 3.75;
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(tableRadius, tableRadius - 0.15, 0.24, 52),
      new THREE.MeshPhysicalMaterial({
        color: 0x0c0c10,
        roughness: 0.36,
        metalness: 0.22,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
      })
    );
    tableTop.position.y = -0.12;
    tableGroup.add(tableTop);

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xe8be6e,
      roughness: 0.24,
      metalness: 0.72,
    });
    const tableTrim = new THREE.Mesh(
      new THREE.TorusGeometry(tableRadius - 0.02, 0.036, 10, 64),
      goldTrimMat
    );
    tableTrim.rotation.x = Math.PI / 2;
    tableTrim.position.y = -0.02;
    tableGroup.add(tableTrim);

    const tableInnerInlay = new THREE.Mesh(
      new THREE.TorusGeometry(tableRadius * 0.74, 0.014, 8, 56),
      goldTrimMat
    );
    tableInnerInlay.rotation.x = Math.PI / 2;
    tableInnerInlay.position.y = 0.002;
    tableGroup.add(tableInnerInlay);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.86, 2.8, 20),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.72 })
    );
    pedestal.position.y = -1.55;
    tableGroup.add(pedestal);
    scene.add(tableGroup);

    // 3. Center Cake Stand with Remaining Cake Centerpiece (shrinks slightly as slices fly out)
    const centerStand = new THREE.Group();
    const standPlatter = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.0, 0.1, 32),
      new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.3 })
    );
    standPlatter.position.y = 0.05;
    centerStand.add(standPlatter);

    const standRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.022, 8, 40), goldTrimMat);
    standRim.rotation.x = Math.PI / 2;
    standRim.position.y = 0.1;
    centerStand.add(standRim);

    // Remaining cake core (artisanal frosted tiers + ganache drips + piped border matching Ch4)
    const coreCake = new THREE.Group();
    const c1 = createFrostedTier(THREE, 0.88, 0.48, 0xf4d9b6, buttercreamBump);
    c1.position.y = 0.1;
    coreCake.add(c1);

    const c1Border = createPipedBorder(THREE, 22, 0.86, 0.1, 0xfff4e0);
    coreCake.add(c1Border);

    const c2 = createFrostedTier(THREE, 0.64, 0.38, 0xe7b68e, buttercreamBump);
    c2.position.y = 0.58;
    coreCake.add(c2);

    const c2Border = createPipedBorder(THREE, 16, 0.62, 0.58, 0xfff4e0);
    coreCake.add(c2Border);

    const cGlaze = createGanache(THREE, 0.64, 0.96);
    coreCake.add(cGlaze);

    centerStand.add(coreCake);
    scene.add(centerStand);

    const binX = isPortrait ? 1.8 : 3.65;
    const binZ = isPortrait ? 3.8 : 2.25;
    const binY = -1.65;
    const dustbin = new THREE.Group();
    dustbin.position.set(binX, binY, binZ);
    const binMat = new THREE.MeshStandardMaterial({
      color: 0x53504c, metalness: 0.36, roughness: 0.68, side: THREE.DoubleSide,
    });
    const binBody = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 1.1, 24, 1, true), binMat);
    dustbin.add(binBody);
    const binInterior = new THREE.Mesh(
      new THREE.CircleGeometry(0.4, 24),
      new THREE.MeshBasicMaterial({ color: 0x16191c, side: THREE.DoubleSide })
    );
    binInterior.rotation.x = -Math.PI / 2;
    binInterior.position.y = 0.49;
    dustbin.add(binInterior);
    const binRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.04, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0x9a8970, metalness: 0.58, roughness: 0.42 })
    );
    binRim.rotation.x = Math.PI / 2;
    binRim.position.y = 0.55;
    dustbin.add(binRim);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.93, 5), binMat);
      rib.position.set(Math.cos(angle) * 0.425, 0, Math.sin(angle) * 0.425);
      dustbin.add(rib);
    }
    scene.add(dustbin);

    // 4. Warm Party String Lights + Soft Bokeh Background (lightweight for phones)
    const stringGroup = new THREE.Group();
    const cordMat = new THREE.MeshBasicMaterial({ color: 0x16161c });
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const bulbColors = [0xffd88a, 0xffb88c, 0xffe8a3, 0xf7d7af];

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.4, 5.2, -5.2),
      new THREE.Vector3(-3.0, 3.85, -5.2),
      new THREE.Vector3(0, 3.4, -5.2),
      new THREE.Vector3(3.0, 3.85, -5.2),
      new THREE.Vector3(7.4, 5.2, -5.2),
    ]);
    stringGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.015, 5, false), cordMat));
    for (let i = 1; i <= 10; i++) {
      const pt = curve.getPoint(i / 11);
      const col = bulbColors[i % bulbColors.length];
      const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: col }));
      bulb.position.set(pt.x, pt.y - 0.1, pt.z);
      stringGroup.add(bulb);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: bokehTex,
          color: col,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.position.copy(bulb.position);
      halo.scale.set(0.85, 0.85, 1);
      stringGroup.add(halo);
    }
    scene.add(stringGroup);

    const bokehCount = isPortrait ? 52 : 75;
    const bokehPos = new Float32Array(bokehCount * 3);
    const bokehCols = new Float32Array(bokehCount * 3);
    const bp = [new THREE.Color('#f0bd78'), new THREE.Color('#ffba92'), new THREE.Color('#f9dfb1')];
    for (let i = 0; i < bokehCount; i++) {
      const i3 = i * 3;
      bokehPos[i3] = (Math.random() - 0.5) * 18;
      bokehPos[i3 + 1] = Math.random() * 8 - 0.5;
      bokehPos[i3 + 2] = -4.5 - Math.random() * 8;
      const c = bp[i % bp.length];
      bokehCols[i3] = c.r;
      bokehCols[i3 + 1] = c.g;
      bokehCols[i3 + 2] = c.b;
    }
    const bokehGeo = new THREE.BufferGeometry();
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehCols, 3));
    const bokehPoints = new THREE.Points(
      bokehGeo,
      new THREE.PointsMaterial({
        size: 0.78,
        map: bokehTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    scene.add(bokehPoints);

    // 5. Semantic DOM Overlay: Header hint, Floating Name Tag Buttons, and Modal Message Card
    const wrapper = document.createElement('section');
    wrapper.className = 'relative w-full h-full pointer-events-none overflow-hidden';
    wrapper.setAttribute('aria-label', 'Cake Distribution');

    const topBanner = document.createElement('div');
    topBanner.className =
      'fixed top-5 sm:top-7 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center px-4 max-w-[72vw]';

    const topTitle = document.createElement('h1');
    topTitle.className =
      'font-display text-lg sm:text-2xl font-semibold text-[#fff2de] leading-tight mt-0.5';
    topTitle.textContent = 'A slice for everyone.';

    topBanner.append(topTitle);
    wrapper.appendChild(topBanner);

    // Layer hosting floating projected name-tag buttons above every landed plate
    const tagsLayer = document.createElement('div');
    tagsLayer.className = 'absolute inset-0 z-10 pointer-events-none';
    wrapper.appendChild(tagsLayer);

    // Modal overlay for friend notes & hero Happy Birthday card
    const modalBackdrop = document.createElement('div');
    modalBackdrop.className =
      'fixed inset-0 z-30 bg-black/75 hidden opacity-0 items-center justify-center px-5 pointer-events-auto';
    modalBackdrop.setAttribute('role', 'dialog');
    modalBackdrop.setAttribute('aria-modal', 'true');

    const modalCard = document.createElement('div');
    modalCard.className =
      'glass-card w-full max-w-[356px] sm:max-w-[440px] rounded-3xl px-6 py-7 sm:px-8 sm:py-8 text-center flex flex-col items-center gap-4';

    const modalKicker = document.createElement('p');
    modalKicker.className = 'text-xs sm:text-sm font-semibold tracking-wide text-[#f0bd78]';

    const modalHeading = document.createElement('h2');
    modalHeading.className =
      'font-display text-2xl sm:text-3xl font-semibold text-[#fff2de] [text-wrap:balance]';

    const modalBody = document.createElement('p');
    modalBody.className = 'text-base leading-relaxed text-[#e5e7eb] max-w-[34ch]';

    const modalActions = document.createElement('div');
    modalActions.className = 'mt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full';

    const modalPrimaryBtn = document.createElement('button');
    modalPrimaryBtn.type = 'button';
    modalPrimaryBtn.className =
      'gold-cta w-full sm:w-auto min-h-[46px] px-7 py-2.5 rounded-full font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#f0bd78]';

    const modalSecondaryBtn = document.createElement('button');
    modalSecondaryBtn.type = 'button';
    modalSecondaryBtn.className =
      'glass-button-secondary hidden w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-full font-display font-medium text-sm sm:text-base text-[#fff2de] hover:border-[#f0bd78]/50 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#dfc4af]';

    modalActions.append(modalPrimaryBtn, modalSecondaryBtn);
    modalCard.append(modalKicker, modalHeading, modalBody, modalActions);
    modalBackdrop.appendChild(modalCard);
    wrapper.appendChild(modalBackdrop);

    ctx.overlayHost.appendChild(wrapper);

    const tableGuide = document.createElement('button');
    tableGuide.type = 'button';
    tableGuide.className = 'cake-photo-guide absolute right-3 sm:right-8 z-20 pointer-events-auto flex items-center gap-2 rounded-2xl border border-[#f0bd78]/65 bg-[#271820]/90 p-2 pr-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.45)] backdrop-blur-md cursor-pointer hover:border-[#ffe0aa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78] disabled:cursor-default';
    tableGuide.style.display = 'none';
    tableGuide.disabled = true;
    tableGuide.setAttribute('aria-label', 'Read the portraits around the table');
    const tableGuidePhoto = document.createElement('img');
    tableGuidePhoto.src = '/people/tammana.PNG';
    tableGuidePhoto.alt = '';
    tableGuidePhoto.className = 'h-12 w-12 shrink-0 rounded-xl border border-[#f0bd78]/70 object-cover';
    const tableGuideText = document.createElement('span');
    tableGuideText.className = 'font-display text-xs leading-snug text-[#fff2de]';
    tableGuideText.textContent = 'Tap each portrait';
    tableGuide.append(tableGuidePhoto, tableGuideText);
    wrapper.appendChild(tableGuide);

    // 6. Build Plates & Slices (1 per CONFIG.friendsMessages + Hero's bigger golden plate in front)
    const placements = getDistributionPlatePositions(
      [...friendsMessages.map((m) => m.name), 'Ajay'],
      friendName,
      isPortrait ? 2.05 : 2.68,
      isPortrait ? 2.05 : 2.55
    );

    const plateNodes: PlateNode[] = [];
    const hitTargets: ThreeTypes.Object3D[] = [];
    let modalOpen = false;
    let tableReady = false;
    let activeModalMode: 'friend' | 'hero' | null = null;
    let activeNoteNode: PlateNode | null = null;
    const updateTableGuide = () => {
      if (!tableReady) return;
      const remaining = plateNodes.filter((plate) => plate.placement.label !== 'Ajay' && !plate.visited).length;
      tableGuide.disabled = remaining > 0;
      tableGuideText.textContent = remaining > 0 ? 'Click all slices to read every message' : 'See the flowers';
      tableGuide.setAttribute('aria-label', remaining > 0 ? 'Click all slices to read every message' : 'Continue to the flowers');
    };

    const escapeSlice = (node: PlateNode) => {
      if (node.escaped || node.placement.isHero || !scene) return;
      node.escaped = true;
      ctx.audio.playSfx('sliceEscape');
      scene.updateMatrixWorld(true);
      const slice = new THREE.Group();
      slice.position.copy(node.group.position);
      scene.add(slice);
      scene.updateMatrixWorld(true);
      node.group.children.slice(2).forEach((piece) => slice.attach(piece));
      const direction = node.group.position.x < 0 ? -1 : 1;
      const escapeTl = gsap.timeline({ onComplete: () => { slice.visible = false; } });
      escapeTl.to(slice.position, {
        x: node.group.position.x + direction * 2.3,
        y: 5.4,
        z: -3.5,
        duration: 1.15,
        ease: 'power2.in',
      });
      escapeTl.to(slice.rotation, { x: Math.PI * 1.4, y: direction * Math.PI, duration: 1.15 }, 0);
      escapeTl.to(slice.scale, { x: 0.03, y: 0.03, z: 0.03, duration: 0.7, ease: 'power2.in' }, 0.45);
      activeTimelines.push(escapeTl);
    };

    const closeModal = () => {
      if (!modalOpen) return;
      if (activeModalMode === 'friend' && activeNoteNode) escapeSlice(activeNoteNode);
      activeNoteNode = null;
      modalOpen = false;
      activeModalMode = null;
      gsap.to(modalBackdrop, {
        opacity: 0,
        duration: 0.22,
        ease: 'power2.in',
        onComplete: () => {
          modalBackdrop.classList.add('hidden');
          modalBackdrop.classList.remove('flex');
        },
      });
    };

    const openPlateCard = (node: PlateNode) => {
      if (destroyed || !tableReady || !node.landed || node.placement.label === 'Ajay') return;
      const firstRead = !node.visited;
      ctx.audio.playSfx('click');
      node.visited = true;
      if (firstRead) {
        ctx.awardXp(node.placement.isHero ? 40 : 20, node.placement.label);
      }
      updateTableGuide();
      const allDone = plateNodes.every((plate) => plate.placement.label === 'Ajay' || plate.visited);
      if (allDone) {
        ctx.unlockQuest('crew-notes', 'All Crew Wishes Read', 50);
      }

      if (node.placement.isHero) {
        activeNoteNode = null;
        activeModalMode = 'hero';
        const savedWish = getBirthdayWish();
        modalKicker.textContent = `Golden Slice · Yours, ${friendName}`;
        modalHeading.textContent = `This slice is yours, ${friendName}.`;
        modalBody.textContent = savedWish
          ? `Here is the biggest slice on the table — plus an extra cheer for your wish ("${savedWish}"). Ready for what comes next? — ${myName}`
          : `Here is the biggest slice on the golden plate, saved right in front for you. Cheers to another unforgettable year of friendship! — ${myName}`;
        ctx.audio.speak(modalBody.textContent);

        modalPrimaryBtn.textContent = 'Close';
        modalSecondaryBtn.classList.add('hidden');
      } else {
        activeNoteNode = node;
        activeModalMode = 'friend';
        const entry = friendsMessages[node.placement.messageIndex];
        modalKicker.textContent = `Birthday Note · From ${entry.name}`;
        modalHeading.textContent = entry.name;
        modalBody.textContent = `“${entry.message}”`;
        ctx.audio.speak(`${entry.name} says: ${entry.message}`);
        modalPrimaryBtn.textContent = 'Close';
        modalSecondaryBtn.classList.add('hidden');

        // Subtle visited style on friend tag
        node.tagBtn.dataset.visited = 'true';
        node.tagBtn.style.borderColor = 'rgba(244, 201, 122, 0.55)';
      }

      modalOpen = true;
      modalBackdrop.classList.remove('hidden');
      modalBackdrop.classList.add('flex');
      gsap.fromTo(modalBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.26, ease: 'power2.out' });
      gsap.fromTo(
        modalCard,
        { opacity: 0, y: 18, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power2.out' }
      );
      modalPrimaryBtn.focus();
    };

    placements.forEach((placement) => {
      const sliceGroup = createCakeSliceOnPlate(THREE, {
        isHero: placement.isHero,
        includePlate: true,
      });
      sliceGroup.scale.setScalar(0.01);
      sliceGroup.position.set(0, 0.65, 0);
      // Orient slice cleanly facing center / front
      sliceGroup.rotation.y = placement.isHero ? -Math.PI / 2 : -placement.angle + Math.PI;
      sliceGroup.userData.plateId = placement.id;

      // Extra golden sparkle glow beneath the hero's golden plate
      if (placement.isHero) {
        const heroGlow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: bokehTex,
            color: 0xffd77a,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        heroGlow.position.set(0, 0.35, 0);
        heroGlow.scale.set(2.1, 2.1, 1);
        sliceGroup.add(heroGlow);
      }

      scene!.add(sliceGroup);
      if (placement.label !== 'Ajay') hitTargets.push(sliceGroup);

      // Floating accessible name tag button projected above the plate
      const tagBtn = document.createElement('button');
      tagBtn.type = 'button';
      const personName = placement.isHero ? friendName : placement.label;
      const portrait = document.createElement('img');
      portrait.src = `/people/${personName.toLowerCase()}.PNG`;
      portrait.alt = '';
      portrait.className = 'h-8 w-8 sm:h-14 sm:w-14 rounded-full object-cover border-2 border-[#f3d4a1] shadow-[0_0_0_4px_rgba(57,32,38,0.8),0_9px_24px_rgba(0,0,0,0.55)]';
      const nameLabel = document.createElement('span');
      nameLabel.className = 'rounded-full bg-[#241820]/85 px-1.5 py-0.5 text-[9px] sm:px-2.5 sm:text-xs text-[#fff2de] shadow-lg';
      nameLabel.textContent = personName;
      tagBtn.append(portrait, nameLabel);
      tagBtn.setAttribute('aria-label', placement.isHero ? `Open ${placement.label} slice` : `Read note from ${placement.label}`);
      if (placement.label === 'Ajay') {
        tagBtn.setAttribute('aria-label', 'Ajay’s cake slice');
        tagBtn.tabIndex = -1;
        tagBtn.style.pointerEvents = 'none';
      }
      tagBtn.className =
        'seated-portrait absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto flex flex-col items-center gap-1 border-0 bg-transparent p-1 font-display cursor-pointer opacity-0 transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0bd78]';

      tagsLayer.appendChild(tagBtn);

      const node: PlateNode = {
        placement,
        group: sliceGroup,
        tagBtn,
        landed: false,
        visited: false,
        escaped: false,
      };
      plateNodes.push(node);

      const onTagClick = () => openPlateCard(node);
      tagBtn.addEventListener('click', onTagClick);
      cleanupListeners.push(() => tagBtn.removeEventListener('click', onTagClick));
    });

    // 7. GSAP Choreography: Camera pulls back + Plates launch in parabolic arcs around the table!
    ctx.setPhase('distributing');
    const masterTl = gsap.timeline();

    // Camera pull-back
    masterTl.to(camera.position, {
      x: endCamPos.x,
      y: endCamPos.y,
      z: endCamPos.z,
      duration: 1.15,
      ease: 'power2.inOut',
    });

    // Slightly shrink center cake core as slices fly out
    masterTl.to(
      coreCake.scale,
      {
        x: 0.72,
        y: 0.78,
        z: 0.72,
        duration: 1.0,
        ease: 'power2.out',
      },
      0.3
    );

    // Launch every plate in staggered parabolic arcs from cake center to its table spot
    plateNodes.forEach((node, idx) => {
      const p = node.placement;
      const startTime = 0.35 + idx * 0.14;
      const flightDuration = p.isHero ? 0.92 : 0.76;
      const peakHeight = p.isHero ? 2.45 : 1.95;

      const arcProxy = { t: 0 };
      masterTl.to(
        arcProxy,
        {
          t: 1,
          duration: flightDuration,
          ease: 'power2.out',
          onUpdate: () => {
            const t = arcProxy.t;
            // Smooth parabolic arc (y peaks cleanly at t = 0.5)
            const x = p.x * t;
            const z = p.z * t;
            const arcY = 0.65 * (1 - t) + Math.sin(t * Math.PI) * peakHeight;
            const s = 0.2 + (p.scale - 0.2) * Math.min(1, t * 1.45);

            node.group.position.set(x, arcY, z);
            node.group.scale.setScalar(s);
          },
          onComplete: () => {
            node.group.position.set(p.x, 0.01, p.z);
            node.group.scale.setScalar(p.scale);
            node.landed = true;
            ctx.audio.playSfx('plateLand', idx);
            gsap.to(node.tagBtn, {
              opacity: 1,
              duration: 0.35,
              ease: 'power2.out',
            });
          },
        },
        startTime
      );
    });

    const ajayNode = plateNodes.find((node) => node.placement.label === 'Ajay')!;
    let fallingCake: ThreeTypes.Group | null = null;
    const fall = { t: 0 };
    masterTl.call(() => {
      topTitle.textContent = 'I know something is wrong...';
    }, undefined, 2.22);
    masterTl.call(() => {
      topTitle.textContent = 'Wait, wait...';
    }, undefined, 2.66);
    masterTl.call(() => {
      topTitle.textContent = "Ajay's slice is slipping!";
      ctx.audio.playSfx('dustbinSlip');
      ctx.audio.speak("Wait, Ajay's slice is slipping!");
      if (!scene) return;
      scene.updateMatrixWorld(true);
      fallingCake = new THREE.Group();
      fallingCake.position.copy(ajayNode.group.position);
      scene.add(fallingCake);
      scene.updateMatrixWorld(true);
      ajayNode.group.children.slice(2).forEach((piece) => fallingCake!.attach(piece));
      gsap.to(ajayNode.tagBtn, { opacity: 0, duration: 0.22 });
    }, undefined, 3.02);
    masterTl.to(fall, {
      t: 1,
      duration: 0.56,
      ease: 'power2.in',
      onUpdate: () => {
        if (!fallingCake) return;
        const t = fall.t;
        fallingCake.position.set(
          ajayNode.placement.x + (binX - ajayNode.placement.x) * t,
          0.01 + Math.sin(t * Math.PI) * 0.38 + (binY + 0.12 - 0.01) * t * t,
          ajayNode.placement.z + (binZ - ajayNode.placement.z) * t
        );
        fallingCake.rotation.set(t * 2.1, t * 0.7, t * 1.35);
      },
    }, 3.08);
    masterTl.call(() => {
      topTitle.textContent = "Ajay's slice landed in the dustbin.";
      ctx.audio.playSfx('dustbinDrop');
      ctx.unlockQuest('ajay-prank', "Ajay's Cake Prank", 35);
      ajayNode.tagBtn.style.display = 'none';
      if (fallingCake) gsap.to(fallingCake.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.16 });
      gsap.to(ajayNode.group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.22 });
    }, undefined, 3.66);
    masterTl.to(dustbin.scale, { x: 1.08, y: 0.96, z: 1.08, duration: 0.1, yoyo: true, repeat: 1 }, 3.66);

    const tightenedPlacements = getDistributionPlatePositions(
      friendsMessages.map((message) => message.name),
      friendName,
      isPortrait ? 2.05 : 2.68,
      isPortrait ? 2.05 : 2.55
    );
    plateNodes.forEach((node) => {
      if (node.placement.label === 'Ajay' || node.placement.isHero) return;
      const destination = tightenedPlacements.find((placement) => placement.label === node.placement.label);
      if (!destination) return;
      masterTl.to(node.group.position, {
        x: destination.x,
        z: destination.z,
        duration: 0.48,
        ease: 'power2.inOut',
      }, 3.82);
    });
    masterTl.call(() => {
      if (fallingCake) fallingCake.visible = false;
      ajayNode.group.visible = false;
      ajayNode.landed = false;
      tableReady = true;
      topTitle.textContent = 'Click all slices to read every message';
      tableGuide.style.display = 'flex';
      updateTableGuide();
      ctx.setPhase('ready');
    }, undefined, 4.34);
    activeTimelines.push(masterTl);

    // 8. Direct 3D Raycasting on Plate Meshes (tapping a 3D plate opens the exact same card as its tag!)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const projVec = new THREE.Vector3();

    const onCanvasTap = (e: PointerEvent) => {
      if (modalOpen || !managed) return;
      // Ignore clicks on buttons/UI controls
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;

      const rect = managed.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, true);
      if (hits.length === 0) return;

      let obj: ThreeTypes.Object3D | null = hits[0].object;
      while (obj && !obj.userData.plateId) {
        obj = obj.parent;
      }
      if (!obj) return;

      const matched = plateNodes.find((n) => n.placement.id === obj!.userData.plateId);
      if (matched && matched.landed) {
        openPlateCard(matched);
      }
    };

    const onPrimaryModalClick = () => {
      closeModal();
    };

    const onTableGuideClick = () => {
      if (tableGuide.disabled || modalOpen) return;
      tableGuide.disabled = true;
      ctx.nextChapter();
    };

    const onSecondaryModalClick = () => {
      closeModal();
    };

    const onBackdropClick = (e: MouseEvent) => {
      if (e.target === modalBackdrop) {
        closeModal();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalOpen) {
        closeModal();
      }
    };

    window.addEventListener('pointerup', onCanvasTap);
    modalPrimaryBtn.addEventListener('click', onPrimaryModalClick);
    tableGuide.addEventListener('click', onTableGuideClick);
    modalSecondaryBtn.addEventListener('click', onSecondaryModalClick);
    modalBackdrop.addEventListener('click', onBackdropClick);
    window.addEventListener('keydown', onKeyDown);

    cleanupListeners.push(
      () => window.removeEventListener('pointerup', onCanvasTap),
      () => modalPrimaryBtn.removeEventListener('click', onPrimaryModalClick),
      () => tableGuide.removeEventListener('click', onTableGuideClick),
      () => modalSecondaryBtn.removeEventListener('click', onSecondaryModalClick),
      () => modalBackdrop.removeEventListener('click', onBackdropClick),
      () => window.removeEventListener('keydown', onKeyDown)
    );

    // 9. Render Loop: Project floating name tags over 3D plates + gentle cozy motion
    loop = createLoopController(
      managed.renderer,
      (_delta, elapsed) => {
        if (!scene || !managed) return;

        // Subtle calm table breathing & bokeh float
        camera.lookAt(0, 0.25, 0.35);
        bokehPoints.position.y = Math.sin(elapsed * 0.4) * 0.16;
        coreCake.rotation.y = elapsed * 0.14;

        // Gentle inviting hover pulse on the front golden hero slice once landed
        const cw = ctx.canvasHost.clientWidth || window.innerWidth;
        const ch = ctx.canvasHost.clientHeight || window.innerHeight;

        for (let i = 0; i < plateNodes.length; i++) {
          const node = plateNodes[i];
          if (node.landed && node.placement.isHero) {
            node.group.position.y = 0.01 + Math.sin(elapsed * 2.6) * 0.035;
          }

          // Project 3D anchor just above each slice into 2D screen coordinates for the floating tag
          const anchorY = node.placement.isHero ? 0.72 : 0.62;
          projVec.set(
            node.group.position.x,
            node.group.position.y + anchorY,
            node.group.position.z
          );
          projVec.project(camera);

          const screenX = (projVec.x * 0.5 + 0.5) * cw;
          const screenY = (-projVec.y * 0.5 + 0.5) * ch;

          // Clamp gently inside viewport padding so edge friend tags never clip on narrow 390px phones
          const padX = cw <= 540 ? 26 : 42;
          const clampedX = Math.max(padX, Math.min(cw - padX, screenX));
          const clampedY = Math.max(70, Math.min(ch - 85, screenY));
          node.tagBtn.style.left = `${clampedX}px`;
          node.tagBtn.style.top = `${clampedY}px`;
        }

        managed.renderer.render(scene, camera);
      },
      managed.isSoftwareGl
    );
    loop.start();
  };

  const destroy = () => {
    destroyed = true;

    cleanupListeners.forEach((fn) => fn());
    cleanupListeners = [];

    activeTimelines.forEach((tl) => tl.kill());
    activeTimelines = [];

    if (loop) {
      loop.stop();
      loop = null;
    }

    if (managed && scene) {
      managed.cleanupResize();
      disposeThreeScene(scene, managed.renderer, extraTextures);
    }
    extraTextures = [];
    scene = null;
    managed = null;
  };

  return { init, destroy };
}
