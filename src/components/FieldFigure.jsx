import { useEffect, useRef } from "react";

// The drawing lives in public/hairline/ as two plain files (the Hairline engine and one figure), so the
// content-security-policy's `script-src 'self'` allows them and they load only on the page that shows them.
let figure;
function loadScript(src, type) {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    if (type) el.type = type;
    el.onload = resolve;
    el.onerror = reject;
    document.head.appendChild(el);
  });
}
function loadFigure() {
  figure ??= loadScript("/hairline/kernel.js").then(async () => {
    let found;
    window.hairline = (f) => (found = f);
    await loadScript("/hairline/field.js", "module");
    return found;
  });
  return figure;
}

export default function FieldFigure() {
  const stageRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    let handle;
    let gone = false;
    loadFigure()
      .then((f) => {
        if (gone || !f) return;
        const HL = window.HL;
        HL.inject(document);
        stage.setAttribute("data-hairline", f.name);
        const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
        handle = f.mount({ stage, svg, read: {} }, f.range[1]);
      })
      .catch(() => {}); // decorative: the text beside it says the same thing
    return () => {
      gone = true;
      handle?.destroy();
      stage.replaceChildren();
    };
  }, []);

  return (
    <figure>
      <div ref={stageRef} role="img" aria-label="A floor of blocks that reacts to the pointer" className="field-stage aspect-[5/4] w-full cursor-pointer" />
      <figcaption className="text-center text-sm text-ink-light">Move over the model. Click or tap to send it a prompt.</figcaption>
    </figure>
  );
}
