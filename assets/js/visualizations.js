(() => {
  "use strict";

  const { PI, cos, sin, hypot, exp, sqrt, min, max, abs } = Math;
  const red = "var(--color-accent)", paper = "var(--color-background)";
  const blue = "var(--study-blue)", ink = "var(--study-ink)";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = value => max(0, min(1, value));
  const mix = (a, b, t) => a + t * (b - a);

  function add(parent, tag, attrs = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }

  function line(parent, [x1, y1], [x2, y2], stroke, width, opacity = 1) {
    return add(parent, "line", { x1, y1, x2, y2, stroke, "stroke-width": width, opacity });
  }
  function dot(parent, [cx, cy], r, fill) {
    return add(parent, "circle", { cx, cy, r, fill, stroke: paper, "stroke-width": .8 });
  }
  function label(parent, x, y, text, anchor = "middle") {
    const node = add(parent, "text", { x, y, "text-anchor": anchor });
    node.textContent = text;
    return node;
  }
  function arrow(parent, [x, y], angle, color, size) {
    add(parent, "path", {
      d: "M-4.8 -2.75L5.2 0L-4.8 2.75L-3.8 0Z", fill: color,
      transform: `translate(${x} ${y}) rotate(${angle * 180 / PI}) scale(${size})`
    });
  }

  function caustic(svg) {
    const radius = 72, duration = 201, span = .94;
    // Move each point on the initial parabola at unit speed along its normal.
    function position(q, time) {
      const d = time / hypot(1, q);
      return [-104 + radius * q * q / 2 + d, q * (radius - d)];
    }
    function curve(timeAt) {
      let d = "";
      for (let i = -45; i <= 45; i++) {
        const q = span * i / 45, [x, y] = position(q, timeAt(q));
        d += (i === -45 ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2);
      }
      return d;
    }
    const path = (stroke, width, opacity = 1) =>
      add(svg, "path", { stroke, "stroke-width": width, opacity });

    for (let i = 0; i < 12; i++) {
      const front = path(blue, i ? .62 : .93, i ? .32 : .88);
      front.setAttribute("d", curve(() => duration * i / 11));
    }
    for (let i = -10; i <= 10; i++) {
      const q = span * i / 10, start = position(q, 0);
      line(svg, start, position(q, duration), blue, .64, .53);
      if (i % 5 === 0) dot(svg, start, 1.9, ink);
    }
    // The derivative of the front with respect to q vanishes at the caustic.
    path(ink, 1.12, .8).setAttribute("d", curve(q => radius * (1 + q * q) ** 1.5));
    const ray = add(svg, "g");
    line(ray, [0, 0], [duration, 0], red, 1.36, .93);
    dot(ray, [0, 0], 2.7, red);
    const halo = path(paper, 2.7, .95), front = path(ink, 1.48);
    const marker = add(svg, "g");
    dot(marker, [0, 0], 3.35, red);
    line(marker, [4, 0], [13, 0], red, 1.4);
    arrow(marker, [13, 0], 0, red, .84);

    let q = -.7 * span, t = 0, transition;
    function placeRay() {
      const transform = `translate(${position(q, 0)}) rotate(${-Math.atan(q) * 180 / PI})`;
      ray.setAttribute("transform", transform);
      marker.setAttribute("transform", transform + ` translate(${t} 0)`);
    }
    return {
      seconds: 11.2,
      select(name, index) {
        cancelAnimationFrame(transition);
        const from = q, target = (index - 1) * span * .7, start = performance.now();
        function move(now) {
          const u = reducedMotion.matches || from === target ? 1 : Math.min(1, (now - start) / 600);
          q = from + (target - from) * u * u * (3 - 2 * u);
          placeRay();
          if (u < 1) transition = requestAnimationFrame(move);
        }
        move(start);
        return `${name} ray selected. The red point follows its ray through the fold in the wavefront.`;
      },
      draw(progress) {
        t = duration * progress;
        const d = curve(() => t);
        halo.setAttribute("d", d);
        front.setAttribute("d", d);
        placeRay();
      }
    };
  }

  function sheets(svg) {
    // Time points up. With exp(iσt), the positive sheet goes forward for Feynman.
    const directions = {
      Feynman: [1, -1], "Anti-Feynman": [-1, 1], Retarded: [1, 1], Advanced: [-1, -1]
    };
    const destination = sign => sign > 0 ? "Future" : "Past";
    function cone(x, frequency) {
      const group = add(svg, "g", { transform: `translate(${x} 0)` });
      // Draw one upward cone and reflect it to get the past half.
      const rim = angle => [46 * cos(angle), -50 + 10.4 * sin(angle)];
      const halves = [1, -1].map(sign => {
        const half = add(group, "g", { transform: `scale(1 ${sign})` });
        for (let i = 0; i < 14; i++) line(half, [0, 0], rim(2 * PI * i / 14), blue, .62, .9);
        for (let i = 1; i <= 7; i++) {
          const r = i / 7;
          add(half, "ellipse", { cy: -50 * r, rx: 46 * r, ry: 10.4 * r,
            stroke: blue, "stroke-width": i === 7 ? .86 : .64 });
        }
        return half;
      });
      const rays = add(group, "g");
      const ring = add(rays, "ellipse", { stroke: red, "stroke-width": 1.45 });
      const markers = [.13, .87].map(f => {
        const [x, y] = rim(PI * f);
        line(rays, [0, 0], [x, y], red, 1.28, .92);
        arrow(rays, [.54 * x, .54 * y], Math.atan2(y, x), red, .7);
        return { x, y, node: dot(rays, [0, 0], 2.46, red) };
      });
      dot(group, [0, 0], 2.9, ink);
      label(svg, x, -66, frequency);
      const caption = label(svg, x, 73, "");
      return {
        select(sign) {
          halves[0].setAttribute("opacity", sign > 0 ? .69 : .27);
          halves[1].setAttribute("opacity", sign < 0 ? .69 : .27);
          rays.setAttribute("transform", `scale(1 ${sign})`);
          caption.textContent = destination(sign);
        },
        move(r) {
          ring.setAttribute("cy", -50 * r);
          ring.setAttribute("rx", 46 * r);
          ring.setAttribute("ry", 10.4 * r);
          for (const { x, y, node } of markers) {
            node.setAttribute("cx", x * r);
            node.setAttribute("cy", y * r);
          }
        }
      };
    }
    const positive = cone(-57, "σ > 0"), negative = cone(57, "σ < 0");
    line(svg, [0, 42], [0, -41], ink, .7, .65);
    arrow(svg, [0, -41], -PI / 2, ink, .66);
    label(svg, 0, -49, "t");
    return {
      seconds: 8.6,
      select(name) {
        const [a, b] = directions[name];
        positive.select(a);
        negative.select(b);
        const direction = destination(a).toLowerCase();
        if (a === b) return `the ${name.toLowerCase()} propagator carries singularities of both frequency signs into the ${direction}.`;
        return `positive frequencies propagate into the ${direction} and negative frequencies into the ${destination(b).toLowerCase()}.`;
      },
      draw(progress) {
        positive.move(progress);
        negative.move(progress);
      }
    };
  }

  // Reuse one SVG path per contour level. Interpolating edge crossings keeps
  // the lines moving smoothly even when the underlying field is sampled on a grid.
  function contours(parent, x0, y0, spacing, width, height, levels, color) {
    const paths = levels.map((_, i) => add(parent, "path", {
      stroke: color, "stroke-width": .84, opacity: .66 + .32 * i / levels.length
    }));
    const round = x => Math.round(x * 100) / 100;
    return field => {
      const curves = levels.map(() => "");
      const points = [];
      for (let row = 0; row < height - 1; row++) {
        for (let col = 0; col < width - 1; col++) {
          const p = row * width + col;
          const a = field[p], b = field[p + 1], c = field[p + width + 1], d = field[p + width];
          const low = min(a, b, c, d), high = max(a, b, c, d);
          if (high < levels[0] || low >= levels[levels.length - 1]) continue;
          const x = x0 + spacing * col, y = y0 + spacing * row;
          for (let k = 0; k < levels.length; k++) {
            const v = levels[k];
            if (v <= low) continue;
            if (v > high) break;
            points.length = 0;
            if ((a < v) !== (b < v)) points.push(round(x + spacing * (v - a) / (b - a)) + " " + round(y));
            if ((b < v) !== (c < v)) points.push(round(x + spacing) + " " + round(y + spacing * (v - b) / (c - b)));
            if ((d < v) !== (c < v)) points.push(round(x + spacing * (v - d) / (c - d)) + " " + round(y + spacing));
            if ((a < v) !== (d < v)) points.push(round(x) + " " + round(y + spacing * (v - a) / (d - a)));
            // Pick the continuous branches in a saddle cell.
            if (points.length === 4 && (a - v) * (c - v) < (b - v) * (d - v)) points.push(points.shift());
            curves[k] += "M" + points[0] + "L" + points[1];
            if (points.length === 4) curves[k] += "M" + points[2] + "L" + points[3];
          }
        }
      }
      paths.forEach((path, k) => path.setAttribute("d", curves[k]));
    };
  }

  function tomography(svg) {
    // Gaussian slowness anomalies given by x, y, width, and amplitude.
    const scenes = [
      [[9, -7, 12, 1]],
      [[-15, -11, 9, 1], [15, 10, 11, .85]],
      [[-15, -15, 8.5, 1], [-9, 17, 7, .8], [19, 0, 8.5, .9]]
    ];
    const radius = 50, size = 101, intervals = 144, start = -.33 * PI;
    const levels = [.075, .155, .26, .39, .53, .68, .81, .93];
    const bundle = add(svg, "g", { transform: "translate(-60 0)" });
    const rays = Array.from({ length: 17 }, (_, i) => {
      const p = (i - 8) * 5.9, half = sqrt(radius * radius - p * p);
      const ray = line(bundle, [p, -half], [p, half], blue, .62);
      dot(bundle, [p, -half], 1.55, ink);
      const detector = dot(bundle, [p, half], 1.55, blue);
      const delay = dot(bundle, [p, half], 1.55, red);
      return { p, ray, detector, delay };
    });
    const clip = add(add(svg, "defs"), "clipPath", { id: "reconstruction-disk" });
    add(clip, "circle", { cx: 60, r: radius });
    const disk = add(svg, "g", { "clip-path": "url(#reconstruction-disk)" });
    const drawModel = contours(svg, -110, -50, 1, size, size, levels, red);
    const drawMap = contours(disk, 10, -50, 1, size, size, levels, ink);
    for (const cx of [-60, 60]) add(svg, "circle", { cx, r: radius, stroke: blue, "stroke-width": .78, opacity: .74 });
    line(svg, [-6, 0], [5, 0], ink, .74, .8);
    arrow(svg, [5, 0], 0, ink, .65);
    label(svg, -60, 67, "Model");
    label(svg, 60, 67, "Reconstruction");

    // Tabulate the ramp-filtered projection of a unit Gaussian by cosine quadrature.
    const profile = new Float32Array(1201);
    for (let j = 0; j < 140; j++) {
      const k = (j + .5) * .05, weight = .05 * k * exp(-k * k / 2);
      for (let i = 0; i < profile.length; i++) profile[i] += weight * cos(k * i / 100);
    }
    let scene, projections;
    const image = new Float32Array(size * size);
    const sum = new Float64Array(size * size);
    let integrated = 0;
    function projection(index) {
      if (projections[index]) return projections[index];
      const angle = start + index * PI / intervals, c = cos(angle), s = sin(angle);
      const values = new Float32Array(size * size);
      for (const [cx, cy, width, height] of scene) {
        for (let i = 0; i < size; i++) {
          const first = ((-radius - cx) * c + (i - radius - cy) * s) / width;
          for (let j = 0; j < size; j++) {
            const p = min(1199, abs(first + j * c / width) * 100), q = Math.floor(p);
            values[i * size + j] += height * mix(profile[q], profile[q + 1], p - q);
          }
        }
      }
      projections[index] = values;
      return values;
    }
    // Integrate new angles as the beam rotates. Reversing the slider removes
    // the same contributions. The last fractional interval changes every frame.
    function reconstruct(progress) {
      const angle = progress * intervals, k = min(intervals - 1, Math.floor(angle)), r = angle - k;
      while (integrated !== k) {
        const step = Math.sign(k - integrated);
        const a = projection(integrated), b = projection(integrated + step);
        for (let p = 0; p < sum.length; p++) sum[p] += step * .5 * (a[p] + b[p]);
        integrated += step;
      }
      const left = projection(k), right = projection(k + 1);
      for (let p = 0; p < sum.length; p++) {
        image[p] = (sum[p] + r * mix(left[p], right[p], .5 * r)) / intervals;
      }
      drawMap(image);
    }
    return {
      seconds: 14.3,
      select(name, index) {
        scene = scenes[index];
        projections = [];
        sum.fill(0);
        integrated = 0;
        image.fill(0);
        for (const [cx, cy, width, height] of scene) {
          for (let p = 0; p < image.length; p++) {
            const x = p % size - radius - cx, y = Math.floor(p / size) - radius - cy;
            image[p] += height * exp(-(x * x + y * y) / (2 * width * width));
          }
        }
        drawModel(image);
        return `Parallel rays cross ${name} slow ${index ? "regions" : "region"}. The measured delays form the image on the right as the rays rotate.`;
      },
      draw(progress) {
        const angle = start + progress * PI;
        bundle.setAttribute("transform", `translate(-60 0) rotate(${angle * 180 / PI})`);
        for (const { p, ray, detector, delay } of rays) {
          let value = 0;
          for (const [cx, cy, width, height] of scene) {
            const offset = (p - cx * cos(angle) - cy * sin(angle)) / width;
            value += height * width / 13 * exp(-.5 * offset * offset);
          }
          const r = 1.45 + 1.72 * clamp(value);
          ray.setAttribute("opacity", .26 + .53 * clamp(value));
          detector.setAttribute("r", r);
          delay.setAttribute("r", r);
          delay.setAttribute("opacity", clamp(value * 1.65));
        }
        reconstruct(progress);
        return "Sweep " + (progress * 180).toFixed(1) + "°";
      }
    };
  }

  // Simulate the same point source in a homogeneous medium and in a medium
  // with one slower disk. The difference gives the scattered part of the wave.
  function acousticShot() {
    const width = 120, height = 58, frames = 259, dt = .004, source = 13;
    const pad = 20, stride = width + 2 * pad, size = stride * (height + 2 * pad);
    const origin = pad * stride + pad, area = width * height;
    const disk = { x: 59, y: 28, radius: 6.25 };
    const damping = new Float32Array(size), speed = new Float32Array(size);
    for (let p = 0; p < size; p++) {
      const x = p % stride - pad, y = Math.floor(p / stride) - pad;
      const distance = max(0, -x, x - width + 1, -y, y - height + 1) / pad;
      damping[p] = exp(-.34 * distance * distance);
      const offset = hypot(x - disk.x, y - disk.y) - disk.radius;
      speed[p] = 1 - .19 * (1 - Math.tanh(offset / 1.25));
    }
    function simulate(uniform) {
      const data = new Float32Array(frames * area);
      let past = new Float32Array(size), now = new Float32Array(size), next = new Float32Array(size);
      // Second-order acoustic stencil, 10 m grid, reference speed 1500 m/s.
      const courant = Float32Array.from(speed, v => .36 * (uniform ? 1 : v));
      for (let t = 1; t < frames; t++) {
        for (let y = 0; y < height; y++) {
          const row = origin + y * stride;
          data.set(now.subarray(row, row + width), t * area + y * width);
        }
        for (let p = stride + 1; p < size - stride - 1; p++) {
          const lap = now[p - 1] + now[p + 1] + now[p - stride] + now[p + stride] - 4 * now[p];
          const w = damping[p];
          next[p] = w * (2 * now[p] - w * past[p] + courant[p] * lap);
        }
        const q = (PI * 9 * (t * dt - .117)) ** 2;
        next[origin + source] += Math.fround((1 - 2 * q) * exp(-q));
        [past, now, next] = [now, next, past];
      }
      return data;
    }
    const direct = simulate(true), scattered = simulate(false);
    for (let p = 0; p < scattered.length; p++) scattered[p] -= direct[p];
    return { width, height, frames, dt, source, disk, direct, scattered };
  }

  function waveform(svg, section) {
    const { width, height, frames, dt, source, disk, direct, scattered } = acousticShot();
    const area = width * height, spacing = 220 / (width - 1), top = -69;
    const X = x => -110 + x * spacing, Y = y => top + y * spacing;
    const waves = add(svg, "g"), image = add(svg, "g");
    const incoming = contours(waves, -110, top, spacing, width, height, [-.069, .048, .111], red);
    const outgoing = contours(waves, -110, top, spacing, width, height, [-.032, -.005, .005, .032], ink);
    const field = new Float32Array(area);
    function showWave(data, draw, time) {
      const frame = min(frames - 2, Math.floor(time)), offset = frame * area;
      for (let p = 0; p < area; p++) {
        field[p] = mix(data[offset + p], data[offset + area + p], time - frame);
      }
      draw(field);
    }

    // Each image is 1000 * (1 - c²/c₀²) on the same grid, fitted offline to
    // this shot with the selected receivers (9 acoustic FWI updates).
    const models = JSON.parse(section.querySelector(".waveform-images").textContent);
    const maps = models.squaredSpeedDeficitPermille;
    const drawImage = contours(image, -110, top, spacing, width, height,
      [25, 42, 60, 81, 110, 144, 181, 212], ink);
    const key = section.querySelectorAll(".study-key span");
    const obstacle = add(svg, "circle", {
      cx: X(disk.x), cy: Y(disk.y), r: disk.radius * spacing, stroke: red, "stroke-width": 1.15
    });
    line(waves, [-49, Y(disk.y)], [X(disk.x - disk.radius) - 2, Y(disk.y)], blue, .6, .6);
    label(waves, -53, Y(disk.y) + 3, "Slow region", "end");
    line(svg, [-110, top], [110, top], ink, .8, .78);
    const emitter = dot(svg, [X(source), top], 3.2, red);
    label(svg, X(source), top - 11, "Source");
    const marked = 7, receiverX = i => 28 + 6 * i;
    const mark = (parent, x, y) => add(parent, "circle", {
      cx: x, cy: y, r: 4.3, stroke: ink, "stroke-width": .85
    });
    const arrayLabel = label(svg, X(receiverX(marked)), top - 11, "");
    const receivers = Array.from({ length: 15 }, (_, i) => {
      const group = add(svg, "g"), point = [X(receiverX(i)), top];
      const halo = add(group, "circle", { cx: point[0], cy: top, fill: ink });
      const sensor = dot(group, point, 2.25, ink);
      if (i === marked) mark(group, point[0], top);
      return { group, halo, sensor };
    });

    // Show the entire pressure trace at the ringed receiver. A fixed
    // compressive scale keeps both the strong direct arrival and weak return visible.
    const baseline = 64, timeX = t => -110 + 220 * t / (frames - 1);
    const traceY = Array.from({ length: frames }, (_, i) => {
      const p = i * area + receiverX(marked);
      return baseline - 3.7 * Math.asinh((direct[p] + scattered[p]) / .003);
    });
    line(svg, [-110, 39], [110, 39], blue, .54, .25);
    mark(svg, -105, 48);
    dot(svg, [-105, 48], 2.25, ink);
    label(svg, -96, 51, "Recorded signal", "start");
    line(svg, [-110, baseline], [110, baseline], blue, .6, .42);
    for (const seconds of [0, .5, 1]) {
      const x = timeX(seconds / dt);
      line(svg, [x, baseline], [x, baseline + 2], blue, .6, .6);
      label(svg, x, 90, seconds + " s", seconds === 0 ? "start" : seconds === 1 ? "end" : "middle");
    }
    const record = add(svg, "path", { stroke: ink, "stroke-width": 1.13 });
    const pointer = dot(svg, [0, 0], 2.15, ink);
    const stages = section.querySelectorAll(".study-stages button");
    let activeStage, lastSample;
    return {
      seconds: 13,
      select(count) {
        const indices = { 1: [marked], 5: [0, 3, marked, 11, 14], 15: receivers.map((_, i) => i) }[count];
        receivers.forEach(({ group }, i) => group.setAttribute("display", indices.includes(i) ? "inline" : "none"));
        arrayLabel.textContent = count === "1" ? "Receiver" : "Receivers";
        drawImage(maps[count].flat());
        return `A source sends a pulse through a slow region. The ringed receiver records the direct wave and the scattered return. The final contours show the image from ${count} ${count === "1" ? "receiver" : "receivers"}.`;
      },
      draw(progress) {
        const time = clamp(progress / .86) * (frames - 1);
        const frame = min(frames - 2, Math.floor(time)), fraction = time - frame;
        const reveal = clamp((progress - .86) / .14);
        const amplitude = (data, x) => abs(mix(data[frame * area + x], data[(frame + 1) * area + x], fraction));
        if (time !== lastSample) {
          showWave(direct, incoming, time);
          showWave(scattered, outgoing, time);
          lastSample = time;
        }
        // The first pulse reaches the marked receiver at about 0.45 s.
        const stage = reveal > 0 ? 2 : time * dt >= .45 ? 1 : 0;
        if (stage !== activeStage) {
          activeStage = stage;
          stages.forEach((button, i) => button.setAttribute("aria-pressed", i === stage));
          const showingImage = stage === 2;
          key[0].textContent = showingImage ? "Slow region" : "Source wave";
          key[1].textContent = showingImage ? "Reconstruction" : "Scattered wave";
          obstacle.setAttribute("stroke-dasharray", showingImage ? "2.6 1.7" : "none");
        }
        waves.setAttribute("opacity", 1 - clamp(reveal * 3));
        image.setAttribute("opacity", reveal * reveal * (3 - 2 * reveal));
        emitter.setAttribute("r", 3.2 + 1.3 * clamp(amplitude(direct, source)));
        receivers.forEach(({ sensor, halo }, i) => {
          const x = receiverX(i);
          const strength = (1 - reveal) * clamp(max(amplitude(direct, x) * 12, amplitude(scattered, x) * 120));
          sensor.setAttribute("r", 2.15 + strength);
          halo.setAttribute("r", 3 + strength * 3.5);
          halo.setAttribute("opacity", .22 * strength);
        });
        let d = "";
        for (let t = 0; t <= frame; t++) {
          d += (t ? "L" : "M") + timeX(t).toFixed(2) + " " + traceY[t].toFixed(2);
        }
        const x = timeX(time), y = mix(traceY[frame], traceY[frame + 1], fraction);
        record.setAttribute("d", d + "L" + x + " " + y);
        pointer.setAttribute("cx", x);
        pointer.setAttribute("cy", y);
        return reveal > 0 ? "Image" : "Time " + (time * dt).toFixed(3) + " s";
      }
    };
  }

  function init(section, create) {
    const player = section.querySelector(".study-player");
    const diagram = player.querySelector(".study-diagram");
    const play = player.querySelector(".study-play");
    const range = player.querySelector("input");
    const choices = section.querySelector(".study-choices");
    const buttons = [...choices.querySelectorAll("button")];
    const detail = section.querySelector('[role="status"]');
    const study = create(diagram.querySelector("svg"), section);
    const parameter = player.querySelector("label");
    const title = section.querySelector("h2, h3").textContent;
    range.setAttribute("aria-label", title + " " + parameter.textContent.toLowerCase());
    let progress = range.valueAsNumber / range.max;
    let playing = false, firstPlay = true, lastTime, frame;

    function draw() {
      const readout = study.draw(progress);
      if (readout) parameter.textContent = readout;
      range.value = Math.round(progress * range.max);
      range.style.setProperty("--progress", progress * 100 + "%");
      range.setAttribute("aria-valuetext", readout || Math.round(progress * 100) + "%");
    }
    function setPlaying(value) {
      playing = value;
      cancelAnimationFrame(frame);
      const action = playing ? "Pause" : progress >= 1 ? "Replay" : "Play";
      play.textContent = action;
      diagram.setAttribute("aria-label", action + " " + title + " animation");
      if (playing) {
        lastTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function tick(time) {
      if (time - lastTime >= 1000 / 60 - 1) {
        progress = min(1, progress + min(time - lastTime, 80) / (1000 * study.seconds));
        lastTime = time;
        draw();
      }
      if (progress >= 1) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    }
    function toggle() {
      if (firstPlay || progress >= 1) {
        progress = 0;
        draw();
      }
      firstPlay = false;
      setPlaying(!playing);
    }
    function select(index) {
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", i === index));
      detail.textContent = study.select(buttons[index].textContent, index);
      draw();
    }
    buttons.forEach((button, i) => button.addEventListener("click", () => select(i)));
    play.addEventListener("click", toggle);
    diagram.addEventListener("click", toggle);
    function seek(position) {
      firstPlay = false;
      progress = position / range.max;
      setPlaying(false);
      draw();
    }
    range.addEventListener("input", () => seek(range.valueAsNumber));
    section.querySelectorAll(".study-stages button").forEach(button => {
      button.addEventListener("click", () => seek(Number(button.dataset.position)));
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) setPlaying(false); });
    reducedMotion.addEventListener("change", () => setPlaying(false));
    select(buttons.findIndex(button => button.getAttribute("aria-pressed") === "true"));
    setPlaying(false);
    for (const element of section.querySelectorAll("[hidden]")) element.hidden = false;
  }

  init(document.getElementById("caustic"), caustic);
  init(document.getElementById("sheets"), sheets);
  init(document.getElementById("tomography"), tomography);
  init(document.getElementById("waveform"), waveform);
})();
