import { useLayoutEffect, useRef, useState } from 'react';

const SHEET = 794; // 210 mm, en pixels CSS

// La feuille, réduite à la place disponible. Le HTML vient du serveur, le même que pour le PDF ; aucun script n'y tourne.
const Preview = ({ html, title }: { html: string; title: string }) => {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(1123); // 297 mm

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / SHEET)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="overflow-hidden" style={{ height: height * scale }}>
      <iframe
        title={title} srcDoc={html} sandbox="allow-same-origin allow-popups"
        onLoad={(event) => setHeight(event.currentTarget.contentDocument!.body.offsetHeight)}
        className="origin-top-left border border-line bg-white" style={{ width: SHEET, height, transform: `scale(${scale})` }}
      />
    </div>
  );
};

export default Preview;
