// Viewer state is expressed relative to each cloud's initial target and
// distance. This keeps differently normalized samples centered when linked.
const ViewerControls = (() => {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motion.matches;

  function framing(camera, controls, radius) {
    const center = controls.target.clone();
    const offset = camera.position.clone().sub(center);
    const distance = offset.length() || 1;
    const size = radius || distance / 2.6;
    camera.near = Math.min(size * 0.01, distance * 0.01);
    camera.far = Math.max(controls.maxDistance, distance) + 4 * size;
    camera.updateProjectionMatrix();
    return { center, offset, distance, size };
  }

  function pose({ camera, controls, home }) {
    return {
      shift: controls.target.clone().sub(home.center).divideScalar(home.distance),
      eye: camera.position.clone().sub(controls.target).divideScalar(home.distance)
    };
  }

  function apply(panel, view) {
    const { camera, controls, home } = panel;
    controls.target.copy(home.center).addScaledVector(view.shift, home.distance);
    camera.position.copy(controls.target).addScaledVector(view.eye, home.distance);
    controls.update();
  }

  function fitDistance(radius, aspect, fov = 45) {
    // The limiting half-angle is horizontal in portrait panels.
    const half = Math.atan(Math.min(aspect, 1) * Math.tan(fov * Math.PI / 360));
    return 1.05 * radius / Math.sin(half);
  }

  function preset(panel, name) {
    const { home, camera, controls } = panel;
    const offset = home.offset.clone();
    if (name !== 'reset') {
      if (name === 'fit') offset.copy(camera.position).sub(controls.target);
      if (name === 'front') offset.set(0, 0, 1);
      if (name === 'side') offset.set(1, 0, 0);
      if (name === 'top') offset.set(0, 1, 0.00001);
      offset.setLength(fitDistance(home.size, camera.aspect, camera.fov));
    }
    controls.target.copy(home.center);
    camera.position.copy(home.center).add(offset);
    controls.update();
  }

  // Rotate around the cloud center. A fixed world-space pivot makes
  // asymmetric HiLiftAeroML samples orbit out of frame during a full turn.
  function scalarCamera(geometry, camera, controls, wheel) {
    geometry.center();
    geometry.computeBoundingSphere();
    const radius = geometry.boundingSphere.radius || 1;
    controls.target.set(0, 0, 0);
    camera.up.set(0, 1, 0);
    camera.position.set(0, 0, (wheel ? -1 : 1) * fitDistance(radius, camera.aspect));
    controls.update();
  }

  function thumbnailMotion(host, controls, wheel) {
    const button = document.createElement('button');
    button.className = 'thumbnail-motion';
    button.type = 'button';
    host.appendChild(button);
    let active, offset = 0;
    const phase = () => performance.now() * Math.PI / 10000 * (wheel ? 1 : -1);
    function set(on) {
      if (active !== undefined && on !== active) offset += (on ? -1 : 1) * phase();
      active = on;
      button.setAttribute('aria-label', active ? 'Pause shape rotation' : 'Rotate shape');
      button.textContent = active ? 'Ⅱ' : '▶';
    }
    set(!reduced());
    button.onclick = () => set(!active);
    controls.addEventListener('start', () => set(false));
    return () => offset + (active ? phase() : 0);
  }

  function touch(canvas) {
    // OrbitControls sets touch-action:none on its canvas. Until the explicit
    // activation, let touches land on the scrollable parent instead.
    const host = canvas.parentElement;
    if (!host) return;
    host.classList.add('touch-view');
    host.querySelector('.touch-toggle')?.remove();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'touch-toggle';
    function toggle(active) {
      host.classList.toggle('touch-active', active);
      button.textContent = active ? 'Done' : 'Interact';
      button.setAttribute('aria-pressed', String(active));
    }
    button.onclick = () => toggle(!host.classList.contains('touch-active'));
    button.onkeydown = e => { if (e.key === 'Escape') toggle(false); };
    toggle(false);
    host.appendChild(button);
  }

  function toolbar(root, onAction, compare = false) {
    const bar = document.createElement('div');
    bar.className = 'viewer-tools';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Camera controls');
    const buttons = {};
    const items = { reset:'Reset', fit:'Fit', front:'Front', side:'Side', top:'Top', ortho:'Ortho' };
    if (compare) Object.assign(items, { link:'Link cameras', rotate:'Rotate' });
    if (document.fullscreenEnabled && root.requestFullscreen) items.expand = 'Full screen';
    for (const [name, label] of Object.entries(items)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      if (name === 'ortho') {
        btn.title = 'Orthographic projection';
        btn.setAttribute('aria-label', btn.title);
        btn.setAttribute('aria-pressed', String(root.classList.contains('orthographic')));
      }
      if (name === 'expand') {
        root.onfullscreenchange = () => {
          btn.textContent = document.fullscreenElement === root ? 'Exit full screen' : label;
        };
      }
      btn.onclick = () => {
        if (name === 'ortho') {
          const active = root.classList.toggle('orthographic');
          btn.setAttribute('aria-pressed', String(active));
          return;
        }
        if (name !== 'expand') return onAction(name);
        if (document.fullscreenElement === root) document.exitFullscreen();
        else root.requestFullscreen().catch(() => { btn.textContent = 'Full screen unavailable'; });
      };
      buttons[name] = btn;
      bar.appendChild(btn);
    }
    root.prepend(bar);
    root.classList.add('viewer-with-tools');
    return buttons;
  }

  // A single switch changes both columns without discarding the other two
  // views. Stacked mobile panels keep their dimensions while hidden.
  function fieldTabs(root) {
    const bar = document.createElement('div');
    bar.className = 'field-tabs';
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','Compare field panels');
    for (const [key, label] of [['gt','GT'],['pred','Prediction'],['error','|Error|']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.dataset.value = key;
      b.onclick = () => {
        root.dataset.layer = key;
        for (const tab of bar.children) tab.setAttribute('aria-pressed', String(tab === b));
      };
      bar.appendChild(b);
    }
    const layer = root.dataset.layer || 'pred';
    bar.querySelector('[data-value="' + layer + '"]').click();
    root.querySelector('.viewer-tools').after(bar);
  }

  function comparison(root, previous = {}) {
    const panels = new Set();
    let linked = previous.linked ?? true;
    let rotating = false, leader = null, updating = false;
    const poses = previous.poses || {};
    const buttons = toolbar(root, command, true);
    buttons.link.setAttribute('aria-pressed', String(linked));
    if (root.querySelector('.cmp-pred-viewer')) fieldTabs(root);
    function rotate(active) {
      rotating = active;
      buttons.rotate.setAttribute('aria-pressed', String(active));
      buttons.rotate.textContent = active ? 'Pause' : 'Rotate';
    }
    rotate(false);
    function publish(src) {
      if (updating || !src.home) return;
      const value = pose(src);
      updating = true;
      try {
        poses[src.side] = value;
        if (linked) poses.a = poses.b = value;
        panels.forEach(p => {
          if (p !== src && (linked || p.side === src.side)) apply(p, value);
        });
      } finally { updating = false; }
    }
    function command(name) {
      if (name === 'rotate') return rotate(!rotating);
      rotate(false);
      if (name === 'link') {
        linked = !linked;
        buttons.link.setAttribute('aria-pressed', String(linked));
        if (linked && leader) publish(leader);
        return;
      }
      updating = true;
      try {
        panels.forEach(p => preset(p, name));
        for (const p of panels) poses[p.side] = pose(p);
      } finally { updating = false; }
      if (linked && leader) publish(leader);
    }
    function register(panel, side, radius) {
      const { camera, controls } = panel;
      panel.side = side;
      panel.home = framing(camera, controls, radius);
      controls.autoRotate = false;
      // Only the panel receiving input may publish. Followers carry no inertia.
      controls.enableDamping = false;
      if (poses[side]) apply(panel, poses[side]);
      panels.add(panel);
      leader ||= panel;
      controls.addEventListener('start', () => { leader = panel; rotate(false); });
      controls.addEventListener('change', () => { if (panel === leader) publish(panel); });
    }
    let last = 0;
    function tick(time) {
      if (!rotating || !leader || !time || time === last) return;
      const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
      last = time;
      const { controls, camera } = leader;
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(camera.up, dt * Math.PI / 36);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    }
    function remove(p) {
      panels.delete(p);
      if (leader === p) leader = panels.values().next().value;
    }
    return { register, remove, tick, snapshot: () => ({ linked, poses }) };
  }
  function genCamera(panel, center, radius, dataset) {
    const key = dataset.toLowerCase();
    const { camera, controls } = panel;
    const length = Math.hypot(2.4, 0.4, 1.6);
    const factor = key.includes('deepwheel') ? (5 / 1.2 * radius / length)
      : key.includes('drivaernet') ? 1 / 1.1 : 1;
    const o = viewCamVec(2.4, 0.4, 1.6, factor);
    controls.target.copy(center);
    controls.minDistance = Math.min(0.5, radius * 0.3);
    controls.maxDistance = Math.max(8, radius * 30);
    camera.position.set(center.x + o.x, center.y + o.y, center.z + o.z);
    controls.update();
    return framing(camera, controls, radius);
  }

  function fieldCamera(panel, center, radius, mode, mobile = false) {
    const { camera, controls } = panel;
    const scale = mobile ? 1.15 : 1;
    const wake = mode === 'wake';
    const d = scale * (wake ? 5.8 : radius * (mode === 'volume' ? 3.5 : 2.6));
    const x = wake ? center.x * 1.5 : center.x;
    const y = wake ? center.y * 0.55 : center.y;
    controls.target.set(x, y, center.z);
    controls.minDistance = Math.min(radius * 0.3, d / 2);
    controls.maxDistance = Math.max(radius * 30, d * 2);
    camera.position.set(x + (wake ? 0.8 : 0), y + d * VIEW_ELEV_SIN, center.z + d * VIEW_ELEV_COS);
    controls.update();
    return framing(camera, controls, radius);
  }
  function legend(host, lo, hi, cap, common) {
    if (!host) return;
    const number = v => Number(v.toPrecision(4)).toString();
    host.innerHTML = '<span>GT / Pred ' + number(lo) + '</span><i class="f2d-legend-turbo"></i><span>' +
      number(hi) + '</span><span>|Error| 0</span><i class="f2d-legend-turbo"></i><span>' +
      number(cap) + '</span><small>' + (common ? 'Shared across models' : 'Local error range') +
      ' · Select a point to inspect its values</small>';
  }
  // Use a render-only orthographic camera. OrbitControls continues to
  // control one pose. The apparent scale at the target plane stays fixed
  // when the projection changes, including at non-default zoom levels.
  const views = new WeakMap();
  function render(THREE, renderer, scene, camera, controls) {
    const canvas = renderer.domElement;
    if (!canvas.isConnected) return;
    let state = views.get(canvas);
    if (!state) {
      const root = canvas.closest('.viewer-with-tools');
      if (!root) return renderer.render(scene, camera);
      const axes = document.createElement('div');
      axes.className = 'view-axes';
      axes.setAttribute('aria-hidden', 'true');
      axes.innerHTML = '<span>X</span><span>Y</span><span>Z</span>';
      canvas.parentElement.appendChild(axes);
      state = { root, axes, rotation: null, drawn: camera };
      views.set(canvas, state);
    }
    const { root, axes } = state;
    if (root.dataset.layer && window.matchMedia('(max-width:700px)').matches) {
      const type = canvas.closest('[data-field-panel]')?.dataset.fieldPanel;
      if (type && type !== root.dataset.layer) return;
    }
    const ortho = root.classList.contains('orthographic');
    const distance = camera.position.distanceTo(controls.target);
    const cloud = scene.children.find(obj => obj.isPoints);
    let drawn = camera, size;
    if (ortho && cloud) {
      const half = distance * Math.tan(camera.fov * Math.PI / 360);
      const width = half * camera.aspect;
      drawn = state.ortho ||= new THREE.OrthographicCamera();
      const radius = cloud.geometry.boundingSphere?.radius || distance;
      drawn.position.copy(camera.position).addScaledVector(camera.getWorldDirection(state.direction ||= new THREE.Vector3()), -radius);
      drawn.quaternion.copy(camera.quaternion);
      Object.assign(drawn, { left:-width, right:width, top:half, bottom:-half, near:camera.near, far:camera.far + radius });
      drawn.updateProjectionMatrix();
      // The Three.js points shader only applies size attenuation in perspective.
      size = cloud.material.size;
      cloud.material.size = size * canvas.clientHeight / (2 * distance);
    }
    state.drawn = drawn;
    try { renderer.render(scene, drawn); }
    finally { if (size !== undefined) cloud.material.size = size; }
    if (!state.rotation?.equals(camera.quaternion)) {
      state.rotation = camera.quaternion.clone();
      const m = camera.matrixWorld.elements;
      for (let i = 0; i < 3; i++) {
        const el = axes.children[i];
        const x = m[i], y = -m[4+i];
        el.style.transform = 'translate(' + (x*23) + 'px,' + (y*23) + 'px)';
        el.style.setProperty('--arm', Math.max(0, Math.hypot(x,y)*23-6) + 'px');
        el.style.setProperty('--angle', Math.atan2(-y,-x) + 'rad');
      }
    }
  }

  // Select the nearest projected sample in CSS pixels. This works for
  // every cloud scale and both projections. Depth breaks screen-space ties.
  function inspect(panels, gt, pred) {
    for (const panel of panels) {
      const canvas = panel.renderer.domElement;
      panel.fieldValues = { gt, pred };
      if (panel.readout) {
        panel.readout.hidden = true;
        continue;
      }
      const output = document.createElement('output');
      output.className = 'point-readout';
      output.hidden = true;
      canvas.parentElement.appendChild(output);
      panel.readout = output;
      panel.controls.addEventListener('change', () => { output.hidden = true; });
      let down;
      canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
      canvas.addEventListener('pointerup', e => {
        if (!down || e.button !== 0 || Math.hypot(e.clientX-down[0], e.clientY-down[1]) > 4) return;
        const rect = canvas.getBoundingClientRect();
        const camera = views.get(canvas)?.drawn || panel.camera;
        const points = panel.points;
        const position = points.geometry.getAttribute('position');
        const v = camera.position.clone();
        let hit = -1, distance = 9, depth = Infinity;
        for (let i = 0; i < position.count; i++) {
          v.fromBufferAttribute(position, i).applyMatrix4(points.matrixWorld).project(camera);
          if (v.z < -1 || v.z > 1) continue;
          const x = rect.left + (v.x + 1) * rect.width / 2;
          const y = rect.top + (1 - v.y) * rect.height / 2;
          const d = Math.hypot(x - e.clientX, y - e.clientY);
          if (d < distance || (d === distance && v.z < depth)) {
            hit = i; depth = v.z; distance = d;
          }
        }
        output.hidden = hit < 0;
        if (hit < 0) return;
        const { gt, pred } = panel.fieldValues;
        const fmt = n => Number(n.toPrecision(5));
        output.textContent = '#' + hit + ' · GT ' + fmt(gt[hit]) + ' · Pred ' + fmt(pred[hit]) +
          ' · |Δ| ' + fmt(Math.abs(gt[hit] - pred[hit]));
      });
    }
  }
  return { scalarCamera, thumbnailMotion, genCamera, fieldCamera, legend, framing, fitDistance, pose, apply, preset,
    touch, toolbar, comparison, reduced, render, inspect };
})();
