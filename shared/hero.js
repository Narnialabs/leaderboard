/* The car on Overview. Two pictures from one camera, the CFD field and a prediction, meet at
   a plane through the car. hero-map.webp says how far each pixel of the body lies from the
   symmetry plane, so the cut follows the body although nothing here is a 3D model.
   The page shows the CFD picture first. Without WebGL it keeps that picture. */
(function () {
  // Written by scripts/render_overview.py. check_site.cjs compares it with renders.json.
  const CUT = {"handle":[[-0.75,0.4503,0.6516],[-0.65,0.4284,0.5992],[-0.55,0.4068,0.567],[-0.45,0.3854,0.5516],[-0.35,0.3644,0.5411],[-0.25,0.3436,0.5334],[-0.15,0.3231,0.5273],[-0.05,0.3029,0.5223],[0.05,0.2829,0.5176],[0.15,0.2631,0.5133],[0.25,0.2436,0.5101],[0.35,0.2243,0.5083],[0.45,0.2053,0.5091],[0.55,0.1867,0.5144],[0.65,0.1685,0.5351],[0.75,0.1508,0.5735]],"labels":{"cfd":0.6,"ai":-0.63}};
  // Metres across the car: 0 is the middle, positive is the far side, which shows the CFD field.
  const FAR = 0.98, NEAR = -1.02;
  const MIDDLE = (FAR + NEAR) / 2, SWING = (FAR - NEAR) / 2;  // from one side to the other
  const PERIOD = 10;      // seconds for one swing there and back
  const PER_PICTURE = 5;  // metres across the car for a drag over the whole width of the picture

  const hero = document.querySelector('.hero');
  const $ = selector => hero.querySelector(selector);
  const figure = $('.hero-figure'), image = $('.hero-image'), handle = $('.hero-handle');
  const play = $('.hero-play'), sizes = [...hero.querySelectorAll('.hero-size')];

  const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }';
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D cfd, first, second, map;
    uniform vec2 view, cells;
    uniform float cut, size, shown, line;
    // Lateral place of the body at a map cell, in metres. 9 is beside the car.
    float body(vec2 cell) {
      vec4 m = texture2D(map, (cell + .5) / cells);
      float code = floor(m.r * 255. + .5) * 16. + floor(m.g * 15. + .5);
      return code < .5 ? 9. : (code - 1.) / 4094. * 2.04 - 1.02;
    }
    // The slope towards the nearer neighbour, because the other may lie on a part in front.
    // The roof falls away from the camera by up to a quarter of a metre a cell.
    float slope(float before, float after) {
      float s = abs(before) < abs(after) ? before : after;
      return abs(s) > .3 ? 0. : s;
    }
    void main() {
      vec2 uv = vec2(gl_FragCoord.x / view.x, 1. - gl_FragCoord.y / view.y);
      vec4 truth = texture2D(cfd, uv);
      vec4 model = mix(truth, mix(texture2D(first, uv), texture2D(second, uv), size), shown);
      vec2 at = uv * cells - .5, cell = floor(at + .5);
      float y = body(cell);
      if (y > 5.) { gl_FragColor = truth; return; }
      vec2 g = vec2(slope(y - body(cell - vec2(1, 0)), body(cell + vec2(1, 0)) - y),
                    slope(y - body(cell - vec2(0, 1)), body(cell + vec2(0, 1)) - y));
      y += dot(g, at - cell);
      float scale = view.x / cells.x;                              // screen pixels per map cell
      float far = (y - cut) / max(length(g), 8e-4) * scale;        // pixels from the cut
      vec4 color = mix(model, truth, smoothstep(-.7, .7, far));
      float thick = view.x / 1640., half_ = max(.8, .95 * thick);
      // Fade the line where the body turns away, because the map is too coarse there.
      float core = (1. - smoothstep(half_ - .5, half_ + .7, abs(far))) * (1. - smoothstep(.03, .09, length(g))) * line;
      float glow = .16 * exp(-abs(far) / (5. * max(1., thick))) * line;
      color.rgb = mix(color.rgb, vec3(.93, .89, 1.) * color.a, core);
      color.rgb += vec3(.6, .38, 1.) * glow * color.a * (1. - core);
      gl_FragColor = color;
    }`;

  let gl, canvas, uniforms, second;  // second: the picture for 200 cars, once it is wanted
  let cut = 0, size = 0, sizeShown = 0, shown = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, phase = 0, offset = 0;
  let inView = false, request = 0, before = 0, frames = 0;

  const load = src => new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('No picture ' + src));
    picture.src = src;
  });
  // The browser has chosen a width and a format for the first picture. The others match it.
  const like = name => image.currentSrc.replace('/hero-', '/' + name + '-');

  function program() {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error('The shader does not link');
    return made;
  }

  function texture(unit, picture) {
    const isMap = unit === 3;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !isMap);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, isMap ? gl.NEAREST : gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  }

  function setUp([truth, first, map]) {
    const made = program();
    gl.useProgram(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(made, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    [truth, first, first, map].forEach((picture, unit) => texture(unit, picture));
    ['cfd', 'first', 'second', 'map'].forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(made, name), unit));
    gl.uniform2f(gl.getUniformLocation(made, 'cells'), map.naturalWidth, map.naturalHeight);
    uniforms = Object.fromEntries(['view', 'cut', 'size', 'shown', 'line'].map(name => [name, gl.getUniformLocation(made, name)]));
    canvas.addEventListener('webglcontextlost', () => {
      cancelAnimationFrame(request);
      gl = null;
      canvas.remove();
      giveUp();
    });
  }

  // The handle rides over the bonnet along the cut.
  function place(cut) {
    const path = CUT.handle;
    const next = path.findIndex(point => point[0] > cut);
    const i = next < 0 ? path.length - 1 : Math.max(1, next);
    const a = path[i - 1], b = path[i];
    const t = Math.max(0, Math.min(1, (cut - a[0]) / (b[0] - a[0])));
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.view, canvas.width, canvas.height);
    gl.uniform1f(uniforms.cut, cut);
    gl.uniform1f(uniforms.size, sizeShown);
    gl.uniform1f(uniforms.shown, shown);
    // The sides of the car are almost parallel to the cut, where a line would break up.
    const line = Math.max(0, Math.min(1, (cut + 0.78) / 0.08, (0.9 - cut) / 0.08));
    gl.uniform1f(uniforms.line, shown * line);
    handle.style.opacity = playing ? line : 1;
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const [x, y] = place(cut);
    handle.style.setProperty('--x', x * 100 + '%');
    handle.style.top = y * 100 + '%';
    // A label whose place on the car has changed sides would be wrong.
    $('.is-cfd').classList.toggle('is-off', cut > CUT.labels.cfd - 0.01);
    $('.is-ai').classList.toggle('is-off', cut < CUT.labels.ai + 0.01);
  }

  // Draw only while something changes and the car is on the screen.
  function redraw() {
    frames = 3;  // WebKit shows a frame when the next one is drawn
    if (!request && inView && gl) { before = 0; request = requestAnimationFrame(frame); }
  }

  function frame(now) {
    const step = before ? Math.min(0.1, (now - before) / 1000) : 0;
    before = now;
    if (playing) {
      phase += step * 2 * Math.PI / PERIOD;
      offset *= Math.exp(-step / 0.7);
      cut = MIDDLE + SWING * Math.sin(phase) + offset;
    }
    const towards = (from, to) => Math.abs(to - from) < 0.004 ? to : from + (to - from) * (1 - Math.exp(-step / 0.12));
    const changing = playing || shown !== 1 || sizeShown !== size;
    shown = towards(shown, 1);
    sizeShown = towards(sizeShown, size);
    draw();
    frames = changing ? 3 : frames - 1;
    request = inView && frames > 0 ? requestAnimationFrame(frame) : 0;
  }

  function report() {
    const share = Math.round(100 * (FAR - cut) / (FAR - NEAR));
    handle.setAttribute('aria-valuenow', share);
    handle.setAttribute('aria-valuetext', share + '% CFD simulation');
  }
  function run(on) {
    playing = on;
    play.setAttribute('aria-label', on ? 'Stop the moving line' : 'Move the line automatically');
    play.classList.toggle('is-playing', on);
    // Start from the place where the line is now, and ease into the swing.
    phase = Math.asin(Math.max(-1, Math.min(1, (cut - MIDDLE) / SWING)));
    offset = cut - MIDDLE - SWING * Math.sin(phase);
    report();
    redraw();
  }
  function moveTo(place) {
    if (playing) run(false);
    cut = Math.max(NEAR, Math.min(FAR, place));
    report();
    redraw();
  }

  function listen() {
    let hold = null;
    for (const target of [$('.hero-stage'), handle]) {
      target.addEventListener('pointerdown', event => {
        if (event.button) return;
        hold = { x: event.clientX, from: null };
        target.setPointerCapture(event.pointerId);
      });
      target.addEventListener('pointermove', event => {
        if (!hold) return;
        // A tap, or a scroll that starts on the car, leaves the line alone.
        if (hold.from === null && Math.abs(event.clientX - hold.x) < 4) return;
        if (hold.from === null) { hold = { x: event.clientX, from: cut }; hero.classList.add('is-held'); }
        moveTo(hold.from - (event.clientX - hold.x) / figure.clientWidth * PER_PICTURE);
      });
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
        target.addEventListener(end, () => { hold = null; hero.classList.remove('is-held'); });
    }
    handle.addEventListener('focus', report);
    handle.addEventListener('keydown', event => {
      const to = { ArrowRight: cut - 0.04, ArrowUp: cut - 0.04, ArrowLeft: cut + 0.04, ArrowDown: cut + 0.04,
        PageUp: cut - 0.2, PageDown: cut + 0.2, Home: FAR, End: NEAR }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      moveTo(to);
    });
    play.addEventListener('click', () => run(!playing));
    sizes.forEach((button, index) => {
      const get = () => { second = second || load(like('hero-ai200')).catch(error => { second = null; throw error; }); return second; };
      if (index) for (const hint of ['pointerenter', 'focus']) button.addEventListener(hint, () => get().catch(() => {}));
      button.addEventListener('click', async () => {
        const chosen = other => sizes.forEach(b => b.setAttribute('aria-pressed', b === other));
        chosen(button);
        if (index && !button.ready) {
          try { texture(2, await get()); button.ready = true; } catch { chosen(sizes[0]); return; }
        }
        // Another size may have been chosen while the picture was loading.
        size = sizes.findIndex(b => b.getAttribute('aria-pressed') === 'true');
        $('.hero-caption a').href = sizes[size].dataset.result;
        $('.is-ai small').textContent = 'trained on ' + sizes[size].textContent;
        redraw();
      });
    });
  }

  function giveUp() {
    gl = null;
    hero.classList.remove('is-live');
    hero.classList.add('is-plain');
  }

  async function start() {
    canvas = document.createElement('canvas');
    canvas.className = 'hero-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('No WebGL');
    setUp(await Promise.all([image.currentSrc, like('hero-ai20'), 'shared/hero-map.webp'].map(load)));
    figure.insertBefore(canvas, $('.hero-stage'));
    if (!playing) shown = 1;
    listen();
    new ResizeObserver(() => {
      canvas.width = Math.min(2200, Math.round(figure.clientWidth * Math.min(2, devicePixelRatio)));
      canvas.height = Math.round(canvas.width / 2);
      redraw();
    }).observe(figure);
    new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) redraw();
    }).observe(figure);
    run(playing);
    hero.classList.add('is-live');
  }
  // The rest of the page comes first.
  const begin = () => start().catch(giveUp);
  if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
})();
