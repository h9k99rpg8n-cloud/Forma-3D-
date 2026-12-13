export interface AppleWebAppCapabilities {
  anchorPositioning: boolean;
  popoverApi: boolean;
  invokerCommands: boolean;
  customizableSelect: boolean;
  scrollAnchoring: boolean;
  opfs: boolean;
  staticRouting: boolean;
  modelElement: boolean;
  webShare: boolean;
}

function supportsCss(prop: string, value: string): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') {
    return false;
  }
  try {
    return CSS.supports(prop, value);
  } catch {
    return false;
  }
}

export function detectAppleWebCapabilities(): AppleWebAppCapabilities {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      anchorPositioning: false,
      popoverApi: false,
      invokerCommands: false,
      customizableSelect: false,
      scrollAnchoring: false,
      opfs: false,
      staticRouting: false,
      modelElement: false,
      webShare: false,
    };
  }

  const popoverApi =
    typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;

  const invokerCommands =
    typeof HTMLButtonElement !== 'undefined' &&
    'commandForElement' in HTMLButtonElement.prototype;

  const opfs =
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function';

  const staticRouting =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    'URLPattern' in window;

  const modelElement =
    'HTMLModelElement' in window ||
    (() => {
      try {
        const el = document.createElement('model');
        return el.constructor !== HTMLUnknownElement;
      } catch {
        return false;
      }
    })();

  const webShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return {
    anchorPositioning: supportsCss('anchor-name', '--forma-dock'),
    popoverApi,
    invokerCommands,
    customizableSelect: supportsCss('appearance', 'base-select'),
    scrollAnchoring: supportsCss('overflow-anchor', 'auto'),
    opfs,
    staticRouting,
    modelElement,
    webShare,
  };
}
