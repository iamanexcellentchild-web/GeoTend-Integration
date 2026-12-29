const KEY = 'geotend-device';

/**
 * Wraps navigator.geolocation.getCurrentPosition() in a promise with
 * friendly error messages, since this is what actually verifies "you are
 * in the room" for attendance — it must be real device GPS, never a
 * hardcoded fallback coordinate.
 */
export function getCurrentPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This device/browser does not support location services.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            reject(new Error('Location permission was denied. Enable location access to check in.'));
            break;
          case error.POSITION_UNAVAILABLE:
            reject(new Error('Your location could not be determined. Move to an open area and try again.'));
            break;
          case error.TIMEOUT:
            reject(new Error('Getting your location timed out. Please try again.'));
            break;
          default:
            reject(new Error('Unable to get your location.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
        ...options,
      }
    );
  });
}

/**
 * True when something in the page, such as a location-changing extension, has
 * replaced the browser's own GPS. Apps that fake GPS for the whole phone are
 * invisible here; the server looks for those by how the location behaves.
 */
export function isLocationReplaced() {
  if (import.meta.env.MODE === 'demo') return false; // the demo replaces it on purpose
  const { geolocation } = navigator;
  return Boolean(geolocation) && (
    Object.hasOwn(navigator, 'geolocation')
    || Object.hasOwn(geolocation, 'getCurrentPosition')
    || !/\[native code\]/.test(Function.prototype.toString.call(geolocation.getCurrentPosition))
  );
}

/**
 * A random id for this browser. The server lets one phone check in one student
 * per class, so it must survive logging out.
 */
export function getDeviceId() {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}
