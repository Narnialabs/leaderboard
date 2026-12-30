/* The car on Overview. Two pictures from one camera, the CFD field and a prediction, meet at
   an upright plane through the car. It turns about an axis behind the car, like a page, so
   that it also crosses the doors. hero-map.webp says when it reaches each pixel of the body,
   so the cut follows the body although nothing here is a 3D model.
   The page shows the CFD picture first, and the cut then comes in from the end where the
   whole car is that picture. Without WebGL the page keeps the picture. */
(function () {
  // Written by scripts/render_overview.py. check_site.cjs compares it with renders.json.
  const CUT = {"handle":[[-0.97,0.8,0.335],[-0.911,0.7916,0.342],[-0.852,0.7818,0.35],[-0.793,0.7705,0.3592],[-0.734,0.7575,0.3695],[-0.675,0.7426,0.381],[-0.616,0.726,0.3936],[-0.557,0.7078,0.407],[-0.497,0.6882,0.421],[-0.438,0.6672,0.4354],[-0.379,0.645,0.4501],[-0.32,0.6219,0.4647],[-0.261,0.598,0.4792],[-0.202,0.5734,0.4934],[-0.143,0.5482,0.5071],[-0.084,0.5229,0.5201],[-0.025,0.4974,0.5324],[0.034,0.4719,0.544],[0.093,0.4465,0.5547],[0.152,0.421,0.5646],[0.211,0.3956,0.5738],[0.27,0.3706,0.582],[0.329,0.3458,0.5894],[0.388,0.3215,0.5959],[0.448,0.2974,0.6017],[0.507,0.2738,0.6066],[0.566,0.2506,0.6108],[0.625,0.2279,0.6143],[0.684,0.2058,0.6171],[0.743,0.1847,0.6192],[0.802,0.165,0.6207],[0.861,0.1485,0.6216],[0.92,0.136,0.622]],"labels":{"cfd":0.96,"ai":-0.28},"middle":0.602};
  // The cut runs from 1, where all of the car shows the prediction, to -1, where all of it
  // shows the CFD field.
  const PERIOD = 10;  // seconds for one swing there and back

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
    // When the cut reaches the body at a map cell. 9 is beside the car.
    float body(vec2 cell) {
      vec4 m = texture2D(map, (cell + .5) / cells);
      float code = floor(m.r * 255. + .5) * 16. + floor(m.g * 15. + .5);
      return code < .5 ? 9. : (code - 1.) / 4094. * 2.04 - 1.02;
    }
    // The slope towards the nearer neighbour, because the other may lie on a part in front.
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
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, phase = 0;
  // A line that does not move stands in the middle, and the prediction fades in beside it.
  let cut = playing ? -1 : CUT.middle, shown = playing ? 1 : 0, size = 0, sizeShown = 0;
  let inView = false, request = 0, before = 0, frames = 0;
  let hold = null;  // the press that may become a drag: where it began, and where the handle was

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

  // The handle rides along the cut, over the bonnet and then the doors. Each point of its path
  // holds the cut, x and y. Past an end the last stretch goes on.
  function along(value, column) {
    const path = CUT.handle, up = column === 0;  // the cut grows along the path, x falls
    const next = path.findIndex(point => up ? point[column] > value : point[column] < value);
    const i = next < 0 ? path.length - 1 : Math.max(1, next);
    const a = path[i - 1], b = path[i], t = (value - a[column]) / (b[column] - a[column]);
    return a.map((from, k) => from + (b[k] - from) * t);
  }
  // Near an end the line leaves the car, and the handle waits on the body.
  function place(cut) {
    const path = CUT.handle;
    return along(Math.max(path[0][0], Math.min(path[path.length - 1][0], cut)), 0).slice(1);
  }

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.view, canvas.width, canvas.height);
    gl.uniform1f(uniforms.cut, cut);
    gl.uniform1f(uniforms.size, sizeShown);
    gl.uniform1f(uniforms.shown, shown);
    // At both ends the cut leaves the car.
    const line = Math.min(1, (1 - Math.abs(cut)) / 0.03);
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
    if (playing && !hold) {
      phase += step * 2 * Math.PI / PERIOD;
      cut = Math.sin(phase);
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
    const share = Math.round(50 * (1 - cut));
    handle.setAttribute('aria-valuenow', share);
    handle.setAttribute('aria-valuetext', share + '% CFD simulation');
  }
  function run(on) {
    playing = on;
    play.setAttribute('aria-label', on ? 'Stop the moving line' : 'Move the line automatically');
    play.classList.toggle('is-playing', on);
    // Start from the place where the line is now.
    phase = Math.asin(cut);
    report();
    redraw();
  }
  function moveTo(place) {
    if (playing) run(false);
    cut = Math.max(-1, Math.min(1, place));
    report();
    redraw();
  }

  function listen() {
    for (const target of [$('.hero-stage'), handle]) {
      target.addEventListener('pointerdown', event => {
        if (event.button) return;
        hold = { x: event.clientX, from: place(cut)[0], moved: false };
        target.setPointerCapture(event.pointerId);
      });
      target.addEventListener('pointermove', event => {
        if (!hold) return;
        // A tap, or a scroll that starts on the car, leaves the line alone.
        if (!hold.moved && Math.abs(event.clientX - hold.x) < 4) return;
        hold.moved = true;
        hero.classList.add('is-held');
        // The path is curved, so look up the cut that keeps the handle at the pointer.
        moveTo(along(hold.from + (event.clientX - hold.x) / figure.clientWidth, 1)[0]);
      });
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
        target.addEventListener(end, () => { hold = null; hero.classList.remove('is-held'); });
    }
    handle.addEventListener('focus', report);
    handle.addEventListener('keydown', event => {
      const to = { ArrowRight: cut - 0.04, ArrowUp: cut - 0.04, ArrowLeft: cut + 0.04, ArrowDown: cut + 0.04,
        PageUp: cut - 0.2, PageDown: cut + 0.2, Home: 1, End: -1 }[event.key];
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

  function fit() {
    canvas.width = Math.min(2200, Math.round(figure.clientWidth * Math.min(2, devicePixelRatio)));
    canvas.height = Math.round(canvas.width / 2);
  }

  async function start() {
    canvas = document.createElement('canvas');
    canvas.className = 'hero-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('No WebGL');
    setUp(await Promise.all([image.currentSrc, like('hero-ai20'), 'shared/hero-map.webp'].map(load)));
    figure.insertBefore(canvas, $('.hero-stage'));
    listen();
    // A new size empties the canvas, so it is filled again before the browser shows it.
    new ResizeObserver(() => { if (gl) { fit(); draw(); redraw(); } }).observe(figure);
    new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) redraw();
    }).observe(figure);
    run(playing);
    fit();
    draw();  // the handle has its place before it can be seen
    hero.classList.add('is-live');
  }
  // The rest of the page comes first.
  const begin = () => start().catch(giveUp);
  if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
})();
