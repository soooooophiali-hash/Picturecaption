const STORAGE_KEY = "poster-slice-generator-v1";
const SAMPLE_TEXT = "在风雪里，所有沉默都比呐喊更有力量。真正重要的答案，往往藏在最冷的时刻。";

const state = {
  imageDataUrl: "",
  sourceText: "",
  canvasRatio: "4:5",
  imageHeightRatio: 62,
  maxCharsPerLine: 10,
  textAlign: "left",
  fontSize: 30,
  fontWeight: "600",
  panelColor: "#f7f4ee",
  textColor: "#0f172a",
  separatorColor: "#d6d3d1",
  accentColor: "#ef4444",
  separatorHeight: 10,
  offsetStep: 12,
  linePaddingY: 18,
  highlightWords: "",
  lines: [],
};

const elements = {
  imageInput: document.getElementById("imageInput"),
  removeImageBtn: document.getElementById("removeImageBtn"),
  sourceText: document.getElementById("sourceText"),
  charCount: document.getElementById("charCount"),
  generateBtn: document.getElementById("generateBtn"),
  autoSplitBtn: document.getElementById("autoSplitBtn"),
  sampleBtn: document.getElementById("sampleBtn"),
  loadDraftBtn: document.getElementById("loadDraftBtn"),
  saveDraftBtn: document.getElementById("saveDraftBtn"),
  resetBtn: document.getElementById("resetBtn"),
  canvasRatio: document.getElementById("canvasRatio"),
  imageHeightRatio: document.getElementById("imageHeightRatio"),
  maxCharsPerLine: document.getElementById("maxCharsPerLine"),
  textAlign: document.getElementById("textAlign"),
  fontSize: document.getElementById("fontSize"),
  fontWeight: document.getElementById("fontWeight"),
  panelColor: document.getElementById("panelColor"),
  textColor: document.getElementById("textColor"),
  separatorColor: document.getElementById("separatorColor"),
  accentColor: document.getElementById("accentColor"),
  separatorHeight: document.getElementById("separatorHeight"),
  offsetStep: document.getElementById("offsetStep"),
  linePaddingY: document.getElementById("linePaddingY"),
  highlightWords: document.getElementById("highlightWords"),
  addLineBtn: document.getElementById("addLineBtn"),
  linesList: document.getElementById("linesList"),
  lineCount: document.getElementById("lineCount"),
  posterFrame: document.getElementById("posterFrame"),
  posterImageArea: document.getElementById("posterImageArea"),
  posterImage: document.getElementById("posterImage"),
  imagePlaceholder: document.getElementById("imagePlaceholder"),
  posterCopyArea: document.getElementById("posterCopyArea"),
  statusText: document.getElementById("statusText"),
  exportPngBtn: document.getElementById("exportPngBtn"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  template: document.getElementById("lineItemTemplate"),
};

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function clampNumber(value, min, max, fallback) {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
}

function normalizeText(text) {
  return text.replace(/\r/g, "").trim();
}

function getSampleImage() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1500">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#dbeafe"/>
          <stop offset="42%" stop-color="#94a3b8"/>
          <stop offset="100%" stop-color="#111827"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="1500" fill="url(#bg)"/>
      <circle cx="980" cy="260" r="160" fill="rgba(255,255,255,.22)"/>
      <path d="M0 1080 L220 760 L460 1000 L710 640 L1200 1150 L1200 1500 L0 1500 Z" fill="#334155"/>
      <path d="M0 1180 L180 900 L460 1100 L790 720 L1200 1220 L1200 1500 L0 1500 Z" fill="#475569"/>
      <path d="M120 540 C220 460, 420 440, 560 520 C710 610, 870 600, 1040 500 L1200 440 L1200 870 L0 870 L0 640 Z" fill="rgba(255,255,255,.20)"/>
    </svg>
  `;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getHighlightWords() {
  return state.highlightWords
    .split(/[，,、\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

function splitLongToken(text, maxChars) {
  const pieces = [];
  let cursor = 0;

  while (cursor < text.length) {
    let target = Math.min(cursor + maxChars, text.length);
    const slice = text.slice(cursor, target);
    const breakCandidates = ["，", "。", "！", "？", "；", "：", ",", ".", "!", "?", ";", ":", "、", " "];
    let breakIndex = -1;

    breakCandidates.forEach((mark) => {
      const idx = slice.lastIndexOf(mark);
      if (idx >= Math.floor(maxChars / 2) && idx > breakIndex) {
        breakIndex = idx;
      }
    });

    if (breakIndex !== -1 && target < text.length) {
      target = cursor + breakIndex + 1;
    }

    pieces.push(text.slice(cursor, target).trim());
    cursor = target;
  }

  return pieces.filter(Boolean);
}

function splitTextIntoLines(text, maxChars) {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  const paragraphs = normalized.split("\n").map((item) => item.trim()).filter(Boolean);
  const lines = [];

  paragraphs.forEach((paragraph) => {
    const clauses = paragraph
      .split(/(?<=[，。！？；：,.!?;:])/)
      .map((item) => item.trim())
      .filter(Boolean);

    clauses.forEach((clause) => {
      if (clause.length <= maxChars) {
        lines.push(clause);
        return;
      }

      splitLongToken(clause, maxChars).forEach((piece) => lines.push(piece));
    });
  });

  return lines.map((line) => ({ id: uid(), text: line }));
}

function syncFormToState() {
  state.sourceText = elements.sourceText.value;
  state.canvasRatio = elements.canvasRatio.value;
  state.imageHeightRatio = clampNumber(elements.imageHeightRatio.value, 40, 78, 62);
  state.maxCharsPerLine = clampNumber(elements.maxCharsPerLine.value, 2, 24, 10);
  state.textAlign = elements.textAlign.value;
  state.fontSize = clampNumber(elements.fontSize.value, 18, 64, 30);
  state.fontWeight = elements.fontWeight.value;
  state.panelColor = elements.panelColor.value;
  state.textColor = elements.textColor.value;
  state.separatorColor = elements.separatorColor.value;
  state.accentColor = elements.accentColor.value;
  state.separatorHeight = clampNumber(elements.separatorHeight.value, 4, 30, 10);
  state.offsetStep = clampNumber(elements.offsetStep.value, 0, 36, 12);
  state.linePaddingY = clampNumber(elements.linePaddingY.value, 10, 36, 18);
  state.highlightWords = elements.highlightWords.value.trim();
}

function updateFormValues() {
  elements.sourceText.value = state.sourceText;
  elements.charCount.textContent = `${state.sourceText.length} 字`;
  elements.canvasRatio.value = state.canvasRatio;
  elements.imageHeightRatio.value = state.imageHeightRatio;
  elements.maxCharsPerLine.value = state.maxCharsPerLine;
  elements.textAlign.value = state.textAlign;
  elements.fontSize.value = state.fontSize;
  elements.fontWeight.value = state.fontWeight;
  elements.panelColor.value = state.panelColor;
  elements.textColor.value = state.textColor;
  elements.separatorColor.value = state.separatorColor;
  elements.accentColor.value = state.accentColor;
  elements.separatorHeight.value = state.separatorHeight;
  elements.offsetStep.value = state.offsetStep;
  elements.linePaddingY.value = state.linePaddingY;
  elements.highlightWords.value = state.highlightWords;
}

function updateStatus(text) {
  elements.statusText.textContent = text;
}

function generateLinesFromSource() {
  syncFormToState();
  state.lines = splitTextIntoLines(state.sourceText, state.maxCharsPerLine);
  renderAll();
  saveDraft(true);
}

function addLine() {
  state.lines.push({ id: uid(), text: "新的文案行" });
  renderLinesEditor();
  renderPosterPreview();
  saveDraft(true);
}

function handleLineAction(action, index) {
  if (action === "delete") {
    state.lines.splice(index, 1);
  }

  if (action === "up" && index > 0) {
    [state.lines[index - 1], state.lines[index]] = [state.lines[index], state.lines[index - 1]];
  }

  if (action === "down" && index < state.lines.length - 1) {
    [state.lines[index + 1], state.lines[index]] = [state.lines[index], state.lines[index + 1]];
  }

  renderLinesEditor();
  renderPosterPreview();
  saveDraft(true);
}

function renderLinesEditor() {
  elements.linesList.innerHTML = "";
  elements.lineCount.textContent = `${state.lines.length} 行`;

  state.lines.forEach((line, index) => {
    const fragment = elements.template.content.cloneNode(true);
    const indexNode = fragment.querySelector(".line-index");
    const textArea = fragment.querySelector(".line-text");
    const actionButtons = fragment.querySelectorAll(".icon-btn");

    indexNode.textContent = `第 ${index + 1} 行`;
    textArea.value = line.text;

    textArea.addEventListener("input", (event) => {
      state.lines[index].text = event.target.value;
      renderPosterPreview();
      saveDraft(true);
    });

    actionButtons.forEach((button) => {
      button.addEventListener("click", () => handleLineAction(button.dataset.action, index));
    });

    elements.linesList.appendChild(fragment);
  });
}

function decorateLineHtml(text) {
  let html = escapeHtml(text);
  getHighlightWords().forEach((word) => {
    const safeWord = escapeRegExp(word);
    html = html.replace(new RegExp(safeWord, "g"), `<span class="copy-line-accent">${escapeHtml(word)}</span>`);
  });
  return html;
}

function renderPosterPreview() {
  syncFormToState();

  elements.posterFrame.className = `poster-frame ratio-${state.canvasRatio.replace(":", "-")}`;
  elements.posterFrame.style.setProperty("--image-height", `${state.imageHeightRatio}%`);
  elements.posterImageArea.style.height = `${state.imageHeightRatio}%`;
  elements.posterCopyArea.style.background = state.panelColor;

  if (state.imageDataUrl) {
    elements.posterImage.src = state.imageDataUrl;
    elements.posterImageArea.classList.add("has-image");
  } else {
    elements.posterImage.removeAttribute("src");
    elements.posterImageArea.classList.remove("has-image");
  }

  elements.posterCopyArea.innerHTML = "";

  if (!state.lines.length) {
    const empty = document.createElement("div");
    empty.className = "empty-copy";
    empty.textContent = "输入文案后点击“生成切割海报”，这里会自动生成下方切割文案区。";
    elements.posterCopyArea.appendChild(empty);
    updateStatus("等待生成");
    return;
  }

  state.lines.forEach((line, index) => {
    const row = document.createElement("div");
    const rowText = document.createElement("div");
    const offset = index % 2 === 0 ? 0 : state.offsetStep;

    row.className = "copy-line";
    rowText.className = "copy-line-text";
    rowText.innerHTML = decorateLineHtml(line.text || "");

    row.style.background = state.panelColor;
    row.style.color = state.textColor;
    row.style.fontSize = `${state.fontSize}px`;
    row.style.fontWeight = state.fontWeight;
    row.style.justifyContent = state.textAlign === "left" ? "flex-start" : state.textAlign === "center" ? "center" : "flex-end";
    row.style.textAlign = state.textAlign;
    row.style.padding = `${state.linePaddingY}px 22px`;
    row.style.marginLeft = `${offset}px`;
    row.style.marginRight = `${Math.max(0, state.offsetStep - offset)}px`;
    row.style.marginBottom = `${state.separatorHeight}px`;
    row.style.setProperty("--separator-height", `${state.separatorHeight}px`);
    row.style.setProperty("--separator-color", state.separatorColor);
    row.style.setProperty("--accent-color", state.accentColor);

    row.appendChild(rowText);
    elements.posterCopyArea.appendChild(row);
  });

  updateStatus("预览已更新");
}

function renderAll() {
  updateFormValues();
  renderLinesEditor();
  renderPosterPreview();
}

function saveDraft(silent = false) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      imageDataUrl: state.imageDataUrl,
      sourceText: state.sourceText,
      canvasRatio: state.canvasRatio,
      imageHeightRatio: state.imageHeightRatio,
      maxCharsPerLine: state.maxCharsPerLine,
      textAlign: state.textAlign,
      fontSize: state.fontSize,
      fontWeight: state.fontWeight,
      panelColor: state.panelColor,
      textColor: state.textColor,
      separatorColor: state.separatorColor,
      accentColor: state.accentColor,
      separatorHeight: state.separatorHeight,
      offsetStep: state.offsetStep,
      linePaddingY: state.linePaddingY,
      highlightWords: state.highlightWords,
      lines: state.lines,
    }),
  );

  if (!silent) {
    updateStatus("草稿已保存");
  }
}

function loadDraft(showAlert = true) {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    if (showAlert) window.alert("没有可恢复的草稿。");
    return;
  }

  try {
    Object.assign(state, JSON.parse(raw));
    renderAll();
    updateStatus("已恢复草稿");
  } catch (error) {
    console.error(error);
    if (showAlert) window.alert("草稿读取失败，请重试。");
  }
}

function resetState() {
  Object.assign(state, {
    imageDataUrl: "",
    sourceText: "",
    canvasRatio: "4:5",
    imageHeightRatio: 62,
    maxCharsPerLine: 10,
    textAlign: "left",
    fontSize: 30,
    fontWeight: "600",
    panelColor: "#f7f4ee",
    textColor: "#0f172a",
    separatorColor: "#d6d3d1",
    accentColor: "#ef4444",
    separatorHeight: 10,
    offsetStep: 12,
    linePaddingY: 18,
    highlightWords: "",
    lines: [],
  });
  renderAll();
  saveDraft(true);
}

function loadSample() {
  state.imageDataUrl = getSampleImage();
  state.sourceText = SAMPLE_TEXT;
  state.lines = splitTextIntoLines(state.sourceText, state.maxCharsPerLine);
  renderAll();
  saveDraft(true);
}

function getCanvasSize(ratio) {
  if (ratio === "1:1") return { width: 1200, height: 1200 };
  if (ratio === "9:16") return { width: 1080, height: 1920 };
  return { width: 1200, height: 1500 };
}

function createImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

function drawRoundedRect(ctx, x, y, width, height, radius, fillStyle) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function drawCoverImage(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  const drawX = x + (width - drawWidth) / 2;
  const drawY = y + (height - drawHeight) / 2;
  ctx.drawImage(image, drawX, drawY, drawWidth, drawHeight);
}

function createCharColorMap(text, keywords, defaultColor, accentColor) {
  const colors = new Array(text.length).fill(defaultColor);
  keywords.forEach((word) => {
    let cursor = text.indexOf(word);
    while (cursor !== -1) {
      for (let i = cursor; i < cursor + word.length; i += 1) {
        colors[i] = accentColor;
      }
      cursor = text.indexOf(word, cursor + word.length);
    }
  });
  return colors;
}

function buildWrappedRows(ctx, text, maxWidth) {
  const rows = [];
  let current = "";

  for (const char of text) {
    const candidate = current + char;
    if (current && ctx.measureText(candidate).width > maxWidth) {
      rows.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }

  if (current) rows.push(current);
  return rows.length ? rows : [""];
}

function drawHighlightedRow(ctx, row, x, baselineY, colors) {
  let cursorX = x;
  for (let i = 0; i < row.length; i += 1) {
    const char = row[i];
    ctx.fillStyle = colors[i];
    ctx.fillText(char, cursorX, baselineY);
    cursorX += ctx.measureText(char).width;
  }
}

async function exportPng() {
  syncFormToState();

  const { width, height } = getCanvasSize(state.canvasRatio);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const imageHeight = Math.round((height * state.imageHeightRatio) / 100);
  const panelPadding = 32;
  const fontSize = Math.round(state.fontSize * (width / 1200));
  const linePaddingY = Math.round(state.linePaddingY * (width / 1200));
  const separatorHeight = Math.round(state.separatorHeight * (width / 1200));
  const offsetStep = Math.round(state.offsetStep * (width / 1200));

  canvas.width = width;
  canvas.height = height;

  if (state.imageDataUrl) {
    try {
      const image = await createImage(state.imageDataUrl);
      drawCoverImage(ctx, image, 0, 0, width, imageHeight);
    } catch (error) {
      console.error(error);
      const gradient = ctx.createLinearGradient(0, 0, width, imageHeight);
      gradient.addColorStop(0, "#dbeafe");
      gradient.addColorStop(1, "#0f172a");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, imageHeight);
    }
  } else {
    const gradient = ctx.createLinearGradient(0, 0, width, imageHeight);
    gradient.addColorStop(0, "#cbd5e1");
    gradient.addColorStop(1, "#334155");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, imageHeight);
  }

  ctx.fillStyle = state.panelColor;
  ctx.fillRect(0, imageHeight, width, height - imageHeight);

  if (!state.lines.length) {
    ctx.fillStyle = "#475569";
    ctx.font = `600 ${Math.round(fontSize * 0.95)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("请先输入文案并生成海报", width / 2, imageHeight + 120);
  } else {
    let currentY = imageHeight + 24;
    const keywords = getHighlightWords();
    ctx.textBaseline = "alphabetic";
    ctx.font = `${state.fontWeight} ${fontSize}px sans-serif`;

    state.lines.forEach((line, index) => {
      const offset = index % 2 === 0 ? 0 : offsetStep;
      const boxX = panelPadding + offset;
      const boxWidth = width - panelPadding * 2 - offset;
      const textX = boxX + 22;
      const contentWidth = boxWidth - 44;
      const wrappedRows = buildWrappedRows(ctx, line.text || "", contentWidth);
      const rowHeight = Math.round(fontSize * 1.38);
      const boxHeight = wrappedRows.length * rowHeight + linePaddingY * 2;

      drawRoundedRect(ctx, boxX, currentY, boxWidth, boxHeight, 18, state.panelColor);

      wrappedRows.forEach((row, rowIndex) => {
        const colors = createCharColorMap(row, keywords, state.textColor, state.accentColor);
        const baselineY = currentY + linePaddingY + fontSize + rowIndex * rowHeight - Math.round(fontSize * 0.15);

        if (state.textAlign === "left") {
          drawHighlightedRow(ctx, row, textX, baselineY, colors);
          return;
        }

        if (state.textAlign === "center") {
          const rowWidth = ctx.measureText(row).width;
          drawHighlightedRow(ctx, row, boxX + (boxWidth - rowWidth) / 2, baselineY, colors);
          return;
        }

        const rowWidth = ctx.measureText(row).width;
        drawHighlightedRow(ctx, row, boxX + boxWidth - 22 - rowWidth, baselineY, colors);
      });

      if (index < state.lines.length - 1) {
        ctx.fillStyle = state.separatorColor;
        ctx.beginPath();
        ctx.moveTo(boxX, currentY + boxHeight);
        ctx.lineTo(boxX + boxWidth - 28, currentY + boxHeight);
        ctx.lineTo(boxX + boxWidth, currentY + boxHeight + separatorHeight);
        ctx.lineTo(boxX, currentY + boxHeight + separatorHeight);
        ctx.closePath();
        ctx.fill();
      }

      currentY += boxHeight + separatorHeight;
    });
  }

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = "poster-slice.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
  updateStatus("已导出 PNG");
}

function exportJson() {
  syncFormToState();
  const blob = new Blob(
    [
      JSON.stringify(
        {
          imageDataUrl: state.imageDataUrl,
          sourceText: state.sourceText,
          canvasRatio: state.canvasRatio,
          imageHeightRatio: state.imageHeightRatio,
          maxCharsPerLine: state.maxCharsPerLine,
          textAlign: state.textAlign,
          fontSize: state.fontSize,
          fontWeight: state.fontWeight,
          panelColor: state.panelColor,
          textColor: state.textColor,
          separatorColor: state.separatorColor,
          accentColor: state.accentColor,
          separatorHeight: state.separatorHeight,
          offsetStep: state.offsetStep,
          linePaddingY: state.linePaddingY,
          highlightWords: getHighlightWords(),
          lines: state.lines,
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "poster-slice-project.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  updateStatus("已导出 JSON");
}

function handleImageUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    state.imageDataUrl = typeof reader.result === "string" ? reader.result : "";
    renderPosterPreview();
    saveDraft(true);
    updateStatus("图片已上传");
  };
  reader.readAsDataURL(file);
}

function bindEvents() {
  elements.imageInput.addEventListener("change", handleImageUpload);
  elements.removeImageBtn.addEventListener("click", () => {
    state.imageDataUrl = "";
    elements.imageInput.value = "";
    renderPosterPreview();
    saveDraft(true);
  });

  elements.sourceText.addEventListener("input", () => {
    syncFormToState();
    elements.charCount.textContent = `${state.sourceText.length} 字`;
    saveDraft(true);
  });

  [
    elements.canvasRatio,
    elements.imageHeightRatio,
    elements.maxCharsPerLine,
    elements.textAlign,
    elements.fontSize,
    elements.fontWeight,
    elements.panelColor,
    elements.textColor,
    elements.separatorColor,
    elements.accentColor,
    elements.separatorHeight,
    elements.offsetStep,
    elements.linePaddingY,
    elements.highlightWords,
  ].forEach((element) => {
    element.addEventListener("input", () => {
      syncFormToState();
      renderPosterPreview();
      saveDraft(true);
    });
    element.addEventListener("change", () => {
      syncFormToState();
      renderPosterPreview();
      saveDraft(true);
    });
  });

  elements.generateBtn.addEventListener("click", generateLinesFromSource);
  elements.autoSplitBtn.addEventListener("click", generateLinesFromSource);
  elements.addLineBtn.addEventListener("click", addLine);
  elements.exportPngBtn.addEventListener("click", exportPng);
  elements.exportJsonBtn.addEventListener("click", exportJson);
  elements.saveDraftBtn.addEventListener("click", () => saveDraft(false));
  elements.loadDraftBtn.addEventListener("click", () => loadDraft(true));
  elements.resetBtn.addEventListener("click", resetState);
  elements.sampleBtn.addEventListener("click", loadSample);
}

function init() {
  bindEvents();
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    loadDraft(false);
  } else {
    state.imageDataUrl = getSampleImage();
    state.sourceText = SAMPLE_TEXT;
    state.lines = splitTextIntoLines(state.sourceText, state.maxCharsPerLine);
    renderAll();
  }
}

init();
