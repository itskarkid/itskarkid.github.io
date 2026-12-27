window.addEventListener('message', async event => {
  const port = event.ports[0];
  if (event.source !== parent || !port || !Array.isArray(event.data)) return;
  const diagrams = [];
  try {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      htmlLabels: false,
      theme: 'neutral',
      fontFamily: 'Arial, sans-serif'
    });
    for (const [index, source] of event.data.entries()) {
      try {
        const {svg} = await mermaid.render('diagram-' + index, source);
        const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
        if (root.localName !== 'svg') throw new Error('Invalid SVG');
        // Give the standalone image intrinsic dimensions for responsive layout.
        const box = root.viewBox.baseVal;
        if (box.width && box.height) {
          root.setAttribute('width', box.width);
          root.setAttribute('height', box.height);
        }
        const description = [...root.querySelectorAll(':scope > title, :scope > desc')]
          .map(node => node.textContent).join('. ');
        diagrams.push({svg: new XMLSerializer().serializeToString(root), description});
      } catch {
        diagrams.push(null); // Leave this fence readable and continue with its siblings.
      }
    }
  } finally {
    port.postMessage(diagrams);
    port.close();
  }
});
