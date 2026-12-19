async function layBanWindows() {
  try {
    const response = await fetch("update.json", { cache: "no-store" });
    if (!response.ok) return;
    const manifest = await response.json();
    const { version, url, notes } = manifest.payload ?? manifest;
    if (!/^v?\d+(?:\.\d+){1,3}$/i.test(String(version))) return;
    const installer = new URL(url);
    if (installer.origin !== "https://github.com" ||
        !/^\/ChamthiDVK\/chamthidvk\.github\.io\/releases\/download\/[^/]+\/[^/]+\.exe$/i.test(installer.pathname)) return;

    const label = `v${String(version).replace(/^v/i, "")}`;
    for (const button of document.querySelectorAll("[data-download]")) {
      button.href = installer.href;
      button.textContent = `Tải bản Windows ${label}`;
    }
    const release = document.getElementById("version");
    release.textContent = `Phiên bản ${label}`;
    release.hidden = false;
    if (typeof notes === "string" && notes.trim()) {
      const description = document.getElementById("release-notes");
      description.textContent = notes.trim();
      description.hidden = false;
    }
  } catch {
    // Các nút vẫn dẫn tới GitHub Releases.
  }
}

layBanWindows();
