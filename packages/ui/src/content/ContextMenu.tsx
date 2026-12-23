import React, { useEffect, useState } from 'react';
import { Menu, type MenuProps } from '@mui/joy';

interface ContextMenuProps extends Omit<MenuProps, 'open' | 'anchorEl' | 'onClose'> {
  x: number;
  y: number;
  onClose(): void;
}

// Standalone, pointer-anchored menus own their outside-click dismissal.
export function ContextMenu({ x, y, onClose, onKeyDown, ...props }: ContextMenuProps) {
  // Joy may mount its portaled popup after this component's first effect.
  const [menu, setMenu] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!menu) return;
    const ownerDocument = menu.ownerDocument;
    const dismissOnClick = (event: MouseEvent) => {
      if (event.button === 0 && !event.composedPath().includes(menu)) onClose();
    };
    const dismissOnPointerDown = (event: PointerEvent) => {
      // macOS Ctrl-click must reach the dismiss-only contextmenu handler first.
      if (!event.ctrlKey) dismissOnClick(event);
    };
    const dismissOutside = (event: MouseEvent) => {
      if (event.composedPath().includes(menu)) return;
      // Dismiss this menu without opening another menu at the clicked location.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    // Dismiss before selection/dragging can suppress click. Capture also sees xterm.
    ownerDocument.addEventListener('pointerdown', dismissOnPointerDown, true);
    ownerDocument.addEventListener('click', dismissOnClick, true);
    ownerDocument.addEventListener('contextmenu', dismissOutside, true);
    return () => {
      ownerDocument.removeEventListener('pointerdown', dismissOnPointerDown, true);
      ownerDocument.removeEventListener('click', dismissOnClick, true);
      ownerDocument.removeEventListener('contextmenu', dismissOutside, true);
    };
  }, [menu, onClose]);

  return <Menu {...props} ref={setMenu} open
    anchorEl={{ getBoundingClientRect: () => new DOMRect(x, y, 0, 0) }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (!event.defaultPrevented && (event.key === 'Escape' || event.key === 'Tab')) onClose();
    }} />;
}
