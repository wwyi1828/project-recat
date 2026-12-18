"use strict";
const $ = (s, root = document) => root.querySelector(s);
const all = (s, root = document) => [...root.querySelectorAll(s)];
const icon = (id) => '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>';
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));

const nav = $("#nav");
function menu(show) {
  nav.classList.toggle("open", show);
  $(".menu").setAttribute("aria-expanded", String(show));
}
$(".menu").onclick = () => menu(!nav.classList.contains("open"));
document.addEventListener("click", (event) => {
  if (!event.target.closest(".menu")) menu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") menu(false);
});
const sections = all("main section[id]");
function activeSection() {
  const current = sections.filter((s) => s.getBoundingClientRect().top <= 150).pop() || sections[0];
  for (const a of all("a", nav)) {
    const active = a.hash === "#" + current.id;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
}
addEventListener("scroll", activeSection, { passive: true });
activeSection();
$("#abstract").textContent = paper.abstract;

const samples = [
  ["hps_bears", "Bears", "Two brown bears swimming in a lake next to green and yellow plants."],
  ["aes_bike", "Bicycle", "A bicycle parked near a curb on the highway."],
  ["hps_umbrella", "Umbrella", "A dark-skinned woman poses beneath an umbrella."],
  ["aes_hills", "Hills", "A very green hillside in the day time."],
  ["ps_ski", "Skiing", "A person skiing in an open area of snow."],
  ["aes_giraffe", "Giraffe", paper.unroll.prompt + "."],
  ["ir_truck", "Forest", "A man and his truck on a trail in a forest."],
  ["ps_crosswalk", "Crosswalk", "A young man walking across a street at a crosswalk."],
  ["hps_wine", "Wine glasses", "Two men holding wine glasses posing for a photo."],
  ["ps_caps", "Dugout", "Many caps and gloves sit in front of the players in a baseball dugout."],
  ["ir_stop", "Stop sign", "A close-up of the stop sign and two street signs."],
  ["ir_selfie", "Mirror selfie", "A man sitting in a room taking a selfie in a mirror."],
].map(([slug, title, prompt]) => ({
  title,
  prompt,
  reward: { aes: "Aesthetic", hps: "HPSv2", ps: "PickScore", ir: "ImageReward" }[slug.split("_")[0]],
  before: "assets/examples/" + slug + "_before.jpg",
  after: "assets/examples/" + slug + "_after.jpg",
}));
const slider = $(".drag"),
  compare = $("#heroCompare");
const thumbs = $(".thumbs");
const batchSize = 5;
function splitAt(n) {
  slider.value = n;
  compare.style.setProperty("--split", n + "%");
  const base = $(".base", compare),
    ours = $(".ours", compare);
  const seam = (compare.clientWidth * n) / 100;
  base.style.opacity = clamp((seam - base.offsetLeft - base.offsetWidth) / 20, 0, 1);
  ours.style.opacity = clamp((ours.offsetLeft - seam) / 20, 0, 1);
  slider.setAttribute("aria-valuetext", n + "% base model, " + (100 - n) + "% ReCAT");
}
slider.oninput = () => splitAt(+slider.value);
let heroIndex = 0;
function showSample(index) {
  heroIndex = (index + samples.length) % samples.length;
  const data = samples[heroIndex];
  const batchStart = Math.floor(heroIndex / batchSize) * batchSize;
  for (const key of ["before", "after"]) {
    const img = $("." + key, compare);
    img.src = data[key];
    img.alt = (key === "before" ? "Base model. " : "ReCAT. ") + data.prompt;
  }
  all("button", thumbs).forEach((b, i) => {
    b.hidden = i < batchStart || i >= batchStart + batchSize;
    b.setAttribute("aria-pressed", String(i === heroIndex));
  });
  $("#casePosition").textContent = `${heroIndex + 1} / ${samples.length}`;
  splitAt(50);
}
samples.forEach((data, i) => {
  const button = document.createElement("button");
  button.innerHTML = '<img src="' + data.after + '" alt="">';
  button.title = data.prompt;
  button.setAttribute("aria-label", "Compare " + data.title);
  button.onclick = () => showSample(i);
  thumbs.append(button);
});
$(".teaser .next").onclick = () => showSample(heroIndex + 1);
$(".teaser .prev").onclick = () => showSample(heroIndex - 1);

// Swiping the thumbnail strip moves between batches without using the image comparison slider.
let swipeStart;
let suppressThumbnailClick = false;
thumbs.addEventListener("pointerdown", (event) => {
  suppressThumbnailClick = false;
  if (event.pointerType !== "mouse") swipeStart = { x: event.clientX, y: event.clientY };
});
thumbs.addEventListener("pointercancel", () => {
  swipeStart = undefined;
});
thumbs.addEventListener("pointerup", (event) => {
  if (!swipeStart) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = undefined;
  if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
  suppressThumbnailClick = true;
  const batchCount = Math.ceil(samples.length / batchSize);
  const batch = Math.floor(heroIndex / batchSize);
  const nextBatch = (batch + (dx < 0 ? 1 : -1) + batchCount) % batchCount;
  showSample(nextBatch * batchSize);
});
thumbs.addEventListener("click", (event) => {
  if (!suppressThumbnailClick || event.detail === 0) return;
  event.preventDefault();
  event.stopPropagation();
  suppressThumbnailClick = false;
}, true);
showSample(0);
new ResizeObserver(() => splitAt(+slider.value)).observe(compare);

const viewer = $("#viewer"),
  movie = $("#movie"),
  video = $("video");
for (const modal of [viewer, movie]) {
  $(".close", modal).onclick = () => modal.close();
  modal.onclick = (e) => {
    if (e.target === modal) modal.close();
  };
}
let imageIndex = 0;
let displayed = samples;
function gallery(i) {
  imageIndex = (i + displayed.length) % displayed.length;
  const data = displayed[imageIndex];
  $("#rewardName").textContent = data.reward + "  /  " + (imageIndex + 1) + " of " + displayed.length;
  $("#prompt").textContent = data.prompt;
  all("img", viewer).forEach((img, n) => {
    img.src = n ? data.after : data.before;
    img.alt = (n ? "ReCAT. " : "Base model. ") + data.prompt;
  });
  if (!viewer.open) viewer.showModal();
  viewer.scrollTop = 0;
}

function renderGallery(reward) {
  displayed = reward === "All" ? samples : samples.filter((sample) => sample.reward === reward);
  for (const b of all("#filters button")) {
    b.setAttribute("aria-pressed", String(b.dataset.reward === reward));
  }
  const pairs = displayed.map(({ before, after, prompt, title, reward }, i) => {
    const b = document.createElement("button");
    b.className = "example";
    b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "Enlarge " + title + " comparison. " + prompt + " Reward: " + reward);
    b.innerHTML = `
      <span class="example-grid">
        <span class="model-label">Base model</span>
        <span class="model-label refined">ReCAT</span>
        <img loading="lazy" width="348" height="348" src="${before}" alt="Base model">
        <img loading="lazy" width="348" height="348" src="${after}" alt="ReCAT">
      </span>
      <span class="example-info"><span>${prompt}</span><span class="reward-label">${reward}</span></span>`;
    b.onclick = () => gallery(i);
    return b;
  });
  $("#cards").replaceChildren(...pairs);
}
for (const reward of ["All", ...new Set(samples.map((sample) => sample.reward))]) {
  const button = document.createElement("button");
  button.dataset.reward = reward;
  button.textContent = reward;
  button.onclick = () => renderGallery(reward);
  $("#filters").append(button);
}
renderGallery("All");
$(".prev", viewer).onclick = () => gallery(imageIndex - 1);
$(".next", viewer).onclick = () => gallery(imageIndex + 1);
viewer.onkeydown = (e) => {
  if (e.key === "ArrowRight") gallery(imageIndex + 1);
  if (e.key === "ArrowLeft") gallery(imageIndex - 1);
};
const playMovie = () =>
  video.play().catch(() => {
    /* Native controls remain available. */
  });
$(".watch").onclick = () => {
  movie.showModal();
  playMovie();
};
movie.onclose = () => video.pause();
all("[data-lang]").forEach(
  (btn) =>
    (btn.onclick = () => {
      if (btn.getAttribute("aria-pressed") === "true") return;
      for (const b of all("[data-lang]")) b.setAttribute("aria-pressed", String(b === btn));
      video.src = btn.dataset.lang === "zh" ? "assets/recat-zh.mp4?v=curves" : "assets/recat.mp4?v=curves";
      playMovie();
    }),
);

// The matrix and the step counter can enter the viewport separately on mobile.
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function playWhenVisible(element, play, stop) {
  let visible = false;
  function refresh() {
    if (visible && !reduceMotion.matches) play();
    else stop();
  }
  reduceMotion.addEventListener("change", refresh);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(element);
}

function setupMethodFigure() {
  const pause = 700;
  const resume = 2800;
  const finish = 3500;
  const period = 4900;
  const timing = { duration: period * 1.5, iterations: Infinity };
  const matrix = $(".matrix");
  const cards = all(".method", matrix);

  // Leave a faint track visible while the trajectory advances along it.
  function track(d, start, end) {
    return `<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
      <path d="${d}" opacity=".15"/>
      <path d="${d}" pathLength="1" stroke-dasharray="1 2" data-trace="${start},${end}"/>
    </g>`;
  }
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="currentColor"/>`;
  const arrow = (x, y, time) =>
    `<path d="M${x - 6} ${y - 6}l6 6-6 6" fill="none" stroke="currentColor"
      stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" data-appear="${time}"/>`;
  const tile = (x, y, time, color = "#8893a2") =>
    `<g data-appear="${time}">
      <rect x="${x - 11}" y="${y - 9}" width="22" height="18" rx="3" fill="${color}"/>
      <path d="M${x - 9} ${y + 6}l7-8 4 4 3-3 5 7Z" fill="white"/>
    </g>`;
  function draw(card, art) {
    card.insertAdjacentHTML("afterbegin", `<svg aria-hidden="true" viewBox="0 0 170 84">${art}</svg>`);
  }

  // Best-of-N finishes every image before selecting the winner.
  const rows = [15, 42, 69];
  draw(
    cards[0],
    rows.map((y) => dot(20, y) + track(`M20 ${y}H149`, 0, 2000) + tile(149, y, 2000)).join("") +
      tile(149, 42, 2800, "#ff6200"),
  );
  // ReNO needs each image before starting the next run.
  draw(
    cards[1],
    tile(24, 42, 0) +
      track("M35 42H75", 300, 1650) +
      arrow(65, 42, 1300) +
      tile(86, 42, 1650) +
      track("M97 42H137", 1900, 3300) +
      arrow(118, 42, 2600) +
      tile(148, 42, 3300, "#ff6200"),
  );
  // Early pruning stops two trajectories before finishing the survivor.
  draw(
    cards[2],
    rows.map((y) => dot(20, y) + track(`M20 ${y}H79`, 0, 1150)).join("") +
      [15, 69]
        .map(
          (y) => `<path d="M72 ${y - 6}l12 12m0-12-12 12" stroke="currentColor"
      stroke-width="2.5" stroke-linecap="round" data-appear="1150"/>`,
        )
        .join("") +
      track("M79 42H149", 1550, 3000) +
      tile(149, 42, 3000, "#ff6200"),
  );
  draw(
    cards[3],
    dot(15, 63) +
      track("M15 63H86", 0, pause) +
      arrow(65, 63, 490) +
      `<g data-appear="${pause}">${dot(86, 63)}
      <path id="controllerLoop" d="M84 49.9A20 20 0 1 1 100.14 44.14v-8v8h8" fill="none"
        stroke="#ff6200" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    </g>` +
      track("M86 63H150", resume, finish) +
      arrow(120, 63, resume + 370) +
      tile(150, 63, finish, "#ff6200"),
  );

  // Fade the completed drawings back to their tracks before the next pass.
  const fadeOut = { offset: 0.93, opacity: 1, easing: "ease-in-out" };
  const loop = $("#controllerLoop");
  loop.style.transformOrigin = "86px 30px";
  function play() {
    for (const node of all("[data-trace]", matrix)) {
      const [start, end] = node.dataset.trace.split(",").map(Number);
      node.animate(
        [
          { offset: 0, strokeDashoffset: 1, opacity: 1 },
          { offset: start / period, strokeDashoffset: 1 },
          { offset: end / period, strokeDashoffset: 0 },
          fadeOut,
          { offset: 1, strokeDashoffset: 0, opacity: 0 },
        ],
        timing,
      );
    }
    for (const node of all("[data-appear]", matrix)) {
      const start = Number(node.dataset.appear);
      node.animate(
        [
          { offset: 0, opacity: 0 },
          { offset: start / period, opacity: 0, easing: "ease-out" },
          { offset: (start + 220) / period, opacity: 1 },
          fadeOut,
          { offset: 1, opacity: 0 },
        ],
        timing,
      );
    }
    loop.animate(
      [
        { offset: 0, transform: "rotate(0deg)" },
        { offset: pause / period, transform: "rotate(0deg)", easing: "cubic-bezier(.33,.12,.67,.88)" },
        { offset: resume / period, transform: "rotate(720deg)" },
        { offset: 1, transform: "rotate(720deg)" },
      ],
      timing,
    );
  }
  function stop() {
    matrix.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  }
  playWhenVisible(matrix, play, stop);
}
setupMethodFigure();

function setupDenoisingCycle() {
  const clock = $("#clock");
  const updates = $("#updates");
  $(".denoise").innerHTML = "<i></i>".repeat(20);
  const bars = all(".denoise i");
  let timer;
  function paint(step, k) {
    bars.forEach((bar, i) => bar.classList.toggle("on", i < step));
    clock.textContent = `Denoising ${step} / 20`;
    updates.textContent = k;
  }
  function restart() {
    clearTimeout(timer);
    let step = 0;
    let k = 0;
    function advance() {
      paint(step, k);
      if (step === 20) {
        timer = setTimeout(restart, 2400);
      } else if (step === 4 && k < 30) {
        k++;
        timer = setTimeout(advance, 100);
      } else {
        step++;
        timer = setTimeout(advance, step <= 4 ? 160 : 96);
      }
    }
    advance();
  }
  function stop() {
    clearTimeout(timer);
    paint(4, 30);
  }
  playWhenVisible($(".cycle"), restart, stop);
}
setupDenoisingCycle();

// Both source sheets are 1800 × 2288. Each 178 px sample starts 29 px below its row header.
const steps = $("#steps"),
  stepTicks = all("[data-k]"),
  play = $("#run");
let timer = null;
function setStep(k) {
  steps.value = k;
  $("#step").textContent = "K = " + k;
  for (const tick of stepTicks) {
    if (+tick.dataset.k === k) tick.setAttribute("aria-current", "step");
    else tick.removeAttribute("aria-current");
  }
  const x = 1 + (k % 10) * 180,
    y = 29 + Math.floor(k / 10) * 208;
  for (const tile of all(".tile")) {
    tile.style.backgroundPosition = (100 * x) / (1800 - 178) + "% " + (100 * y) / (2288 - 178) + "%";
    tile.style.backgroundImage = k ? "" : "url(assets/examples/aes_giraffe_before.jpg)";
    tile.style.backgroundSize = k ? "" : "cover";
    tile.setAttribute(
      "aria-label",
      (tile.classList.contains("ram") ? "RAM only" : "RAM with calibration") + ", step " + k,
    );
  }
  $("#stageNote").textContent =
    k === 0
      ? "Both runs start from the same frozen generator output."
      : k <= 30
        ? "Within the training range. RFC was calibrated on 30-step runs."
        : k < 55
          ? "Past the calibration horizon. Each update takes the same step size as before."
          : "From step 55 onward, the uncalibrated score stays below its starting point in this example.";
}
function stop() {
  clearInterval(timer);
  timer = null;
  play.innerHTML = icon("play") + (+steps.value === 109 ? "Replay" : "Play steps");
}
steps.oninput = () => {
  setStep(+steps.value);
  stop();
};
stepTicks.forEach((b) => {
  b.style.left = (+b.dataset.k / 109) * 100 + "%";
  b.onclick = () => {
    setStep(+b.dataset.k);
    stop();
  };
});
play.onclick = () => {
  if (timer !== null) {
    stop();
    return;
  }
  if (+steps.value === 109) setStep(0);
  play.innerHTML = icon("pause") + "Pause";
  timer = setInterval(() => {
    setStep(+steps.value + 1);
    if (+steps.value >= 109) stop();
  }, 105);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
setStep(+steps.defaultValue);

const models = paper.models.map((m) => m.id);
const { series, ks } = paper.curves;
const colors = ["#b94800", "#25425f", "#7650a2"];
const reward = $("#reward"),
  plot = $("#plot"),
  readout = $("#values");
for (const key of ["Aesthetic", "ImageReward", "HPSv2", "PickScore"]) reward.add(new Option(key, key));
const visible = new Set(models);
let index = ks.indexOf(30);
let chartX;
models.forEach((model, i) => {
  const button = document.createElement("button");
  button.innerHTML = '<i style="background:' + colors[i] + '"></i>' + model;
  button.setAttribute("aria-pressed", "true");
  button.onclick = () => {
    if (visible.has(model)) {
      if (visible.size === 1) return;
      visible.delete(model);
    } else visible.add(model);
    button.setAttribute("aria-pressed", String(visible.has(model)));
    chart();
  };
  $("#legend").append(button);
});
plot.tabIndex = 0;
plot.setAttribute("role", "slider");
plot.setAttribute("aria-label", "Inspect refinement steps");
plot.setAttribute("aria-valuemin", "0");
plot.setAttribute("aria-valuemax", "50");
function chart() {
  const w = plot.clientWidth;
  if (!w) return;
  const h = w < 510 ? 280 : 345,
    L = w < 510 ? 41 : 55,
    R = w - 16,
    T = 44,
    B = h - 51;
  const x = (chartX = (i) => L + ((R - L) * i) / 5);
  const key = reward.value;
  const ymax = { Aesthetic: 1.6, ImageReward: 0.4, HPSv2: 1, PickScore: 0.6 }[key];
  const y = (v) => B - ((B - T) * v) / ymax,
    X = x(3);
  let svg = `<rect x="${X}" y="${T}" width="${R - X}" height="${B - T}" fill="#fff3eb"/>
 <path d="M${X} ${T - 10}V${B}" stroke="#d45506" stroke-dasharray="5 5"/>
 <text x="${Math.min(X, w - 94)}" y="22" text-anchor="middle" style="fill:#aa4200">Calibration ends · K = 30</text>`;
  for (let j = 0; j <= 4; j++) {
    const v = (ymax * j) / 4;
    svg += `<path d="M${L} ${y(v)}H${R}" stroke="#d9dde3"/><text x="${L - 9}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(2)}</text>`;
  }
  svg += `<text x="${(L + R) / 2}" y="${h - 7}" text-anchor="middle">Refinement steps K</text>`;
  ks.forEach(
    (k, i) =>
      (svg += `<text x="${x(i)}" y="${B + 21}" text-anchor="middle" style="fill:${i === index ? "#161d26" : "#525e6c"};font-weight:${i === index ? 700 : 400}">${k}</text>`),
  );
  if (index !== 3) svg += `<path d="M${x(index)} ${T}V${B}" stroke="#536272" stroke-dasharray="3 4"/>`;
  const values = [];
  models.forEach((model, m) => {
    if (!visible.has(model)) return;
    const points = series[model][key],
      color = colors[m];
    svg += `<polyline fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" points="${points.map((v, i) => x(i) + "," + y(v)).join(" ")}"/>`;
    points.forEach(
      (v, i) =>
        (svg += `<circle cx="${x(i)}" cy="${y(v)}" r="${i === index ? 6 : 4}" stroke="#fff" stroke-width="1.5" fill="${color}"/>`),
    );
    values.push(
      `<span style="color:${color}">${model} <strong>+${points[index].toFixed(3)}</strong></span>`,
    );
  });
  plot.innerHTML = `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${svg}</svg>`;
  readout.innerHTML = "<b>K = " + ks[index] + "</b>" + values.join("");
  plot.setAttribute("aria-valuenow", String(ks[index]));
  plot.setAttribute(
    "aria-valuetext",
    all("b,span", readout)
      .map((el) => el.textContent)
      .join(", "),
  );
}
function choosePoint(i) {
  i = clamp(i, 0, ks.length - 1);
  if (i !== index) {
    index = i;
    chart();
  }
}
function inspectPoint(e) {
  const a = e.clientX - plot.getBoundingClientRect().left;
  choosePoint(Math.round((a - chartX(0)) / (chartX(1) - chartX(0))));
}
plot.onpointerdown = inspectPoint;
plot.onpointermove = (e) => {
  if (e.pointerType === "mouse" || e.buttons) inspectPoint(e);
};
plot.onkeydown = (e) => {
  const next = {
    ArrowLeft: index - 1,
    ArrowDown: index - 1,
    ArrowRight: index + 1,
    ArrowUp: index + 1,
    Home: 0,
    End: 5,
  }[e.key];
  if (next !== undefined) {
    e.preventDefault();
    choosePoint(next);
  }
};
reward.onchange = chart;
// The SVG height depends on the available width. Redraw on width changes only.
let plotWidth = plot.clientWidth;
new ResizeObserver(() => {
  if (plot.clientWidth === plotWidth) return;
  plotWidth = plot.clientWidth;
  requestAnimationFrame(chart);
}).observe(plot);
chart();

const modelSelect = $("#model");
const metricLabels = all("thead th")
  .slice(2)
  .map((th) => th.textContent);
models.forEach((name) => modelSelect.add(new Option(name, name)));
function table() {
  const model = paper.models[modelSelect.selectedIndex];
  $("#modelSummary").textContent =
    `Base time ${model.baseTimeS.toFixed(3)} s per image. ReCAT adds ${model.recatAddedMs} ms (${model.overheadPct}%) using a ${model.controllerParams}-parameter controller at denoising step ${model.interveneStep}.`;
  const rows = [
    ["ReCAT", "ReCAT · one image"],
    ["BestOf2", "Best-of-2"],
    ["ReCAT_BestOf2", "ReCAT + Best-of-2"],
    ["ReNO2", "ReNO · N = 2"],
  ];
  $("#rows").innerHTML = rows
    .map(([key, label]) => {
      const r = paper.results[model.id][key];
      return (
        "<tr><td>" +
        label +
        "</td><td>" +
        (r.addedS < 1 ? Math.round(1000 * r.addedS) + " ms" : r.addedS.toFixed(2) + " s") +
        "</td>" +
        ["IR", "Aes", "HPS", "Pick"]
          .map(
            (metric, i) =>
              `<td><span aria-hidden="true">${metricLabels[i]}</span>+${r[metric].toFixed(3)}</td>`,
          )
          .join("") +
        "</tr>"
      );
    })
    .join("");
}
modelSelect.onchange = table;
table();
