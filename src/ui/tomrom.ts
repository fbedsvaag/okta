import { useState } from "react";

/**
 * Høyreklikk på et tomt område gir «Ny …» for siden du står på (33.10).
 *
 * Sett `onContextMenu` på flaten. En rad eller ting under pekeren som har
 * sin egen meny, kaller `preventDefault()` først, og da står denne. I et
 * tekstfelt eller i editoren tar tekstmenyen over (`Tekstmeny`).
 */
export function useTomromsmeny() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  return {
    pos,
    lukk: () => setPos(null),
    onContextMenu: (e: React.MouseEvent) => {
      if (e.defaultPrevented) return;
      const mal = e.target as HTMLElement;
      if (
        mal.closest(
          "input, textarea, [contenteditable=true], [contenteditable=''], [role=menu]",
        )
      )
        return;
      e.preventDefault();
      setPos({ x: e.clientX, y: e.clientY });
    },
  };
}
