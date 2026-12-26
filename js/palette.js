function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function extractPalette(img) {
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = 48;
    canvas.height = 48;
    ctx.drawImage(img, 0, 0, 48, 48);
    const { data } = ctx.getImageData(0, 0, 48, 48);

    const buckets = [];
    for (let i = 0; i < data.length; i += 16 * 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 25 || lum > 235) continue;
      buckets.push(rgbToHex(r, g, b));
    }

    const step = Math.max(1, Math.floor(buckets.length / 5));
    const swatches = [];
    for (let i = 0; i < buckets.length && swatches.length < 5; i += step) {
      swatches.push(buckets[i]);
    }
    return swatches.length ? swatches : ["#e8d2ae", "#9c7c54", "#4f6272", "#7a4938", "#d7cbb8"];
  } catch {
    return ["#e8d2ae", "#9c7c54", "#4f6272", "#7a4938", "#d7cbb8"];
  }
}