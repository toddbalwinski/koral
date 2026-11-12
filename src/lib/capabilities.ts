/** True when the browser can make a WebGL context (the reef world needs one). */
export function webglAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl') !== null
  } catch {
    return false
  }
}
