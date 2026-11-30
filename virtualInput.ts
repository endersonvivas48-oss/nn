/**
 * Control unificado del D-Pad / Joystick virtual táctil
 * Reemplaza propiedades globales en `window` con un canal reactivo/síncrono seguro
 */

export interface VirtualDpadState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

const virtualDpadState: VirtualDpadState = {
  up: false,
  down: false,
  left: false,
  right: false,
};

export const virtualInput = (() => {
  const listeners = new Set<() => void>();
  const notify = () => {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (_) {}
    });
  };

  return {
    getState(): Readonly<VirtualDpadState> {
      return virtualDpadState;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setUp(active: boolean) {
      if (virtualDpadState.up === active) return;
      virtualDpadState.up = active;
      notify();
    },
    setDown(active: boolean) {
      if (virtualDpadState.down === active) return;
      virtualDpadState.down = active;
      notify();
    },
    setLeft(active: boolean) {
      if (virtualDpadState.left === active) return;
      virtualDpadState.left = active;
      notify();
    },
    setRight(active: boolean) {
      if (virtualDpadState.right === active) return;
      virtualDpadState.right = active;
      notify();
    },
    reset() {
      if (
        !virtualDpadState.up &&
        !virtualDpadState.down &&
        !virtualDpadState.left &&
        !virtualDpadState.right
      ) {
        return;
      }
      virtualDpadState.up = false;
      virtualDpadState.down = false;
      virtualDpadState.left = false;
      virtualDpadState.right = false;
      notify();
    },
  };
})();
