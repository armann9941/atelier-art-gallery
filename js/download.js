export async function downloadOriginal(artwork, notify) {
  if (!artwork?.imageUrl) return;
  const slug = (artwork.title || "masterpiece").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  notify?.("Preparing download...");
  try {
    const res = await fetch(artwork.imageUrl);
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify?.("Saved original artwork");
  } catch {
    window.open(artwork.imageUrl, "_blank", "noopener,noreferrer");
    notify?.("Opened artwork in a new tab");
  }
}

export function downloadFramedWallpaper(imgEl, artwork, notify) {
  if (!imgEl?.complete || !imgEl.naturalWidth) {
    return downloadOriginal(artwork, notify);
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1920;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#11100e";
    ctx.fillRect(0, 0, 1920, 1080);

    const maxW = 1480, maxH = 780;
    const scale = Math.min(maxW / imgEl.naturalWidth, maxH / imgEl.naturalHeight);
    const w = imgEl.naturalWidth * scale;
    const h = imgEl.naturalHeight * scale;
    const x = (1920 - w) / 2;
    const y = 95 + (maxH - h) / 2;

    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 45;
    ctx.drawImage(imgEl, x, y, w, h);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#f7f2ea";
    ctx.font = "500 34px Georgia, serif";
    ctx.fillText(artwork.title, x, 955);

    ctx.fillStyle = "#e8d2ae";
    ctx.font = "20px Inter, sans-serif";
    ctx.fillText(`${artwork.artist} · ${artwork.date || ""} · ${artwork.museum}`, x, 992);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/jpeg", 0.92);
    a.download = "atelier-wallpaper-1080p.jpg";
    a.click();
    notify?.("Exported 1080p framed wallpaper");
  } catch {
    downloadOriginal(artwork, notify);
  }
}