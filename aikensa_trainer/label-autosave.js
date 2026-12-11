/* Debounced auto-save for the annotation editor. labeling.js decides when saving is allowed. */
var labelAutoSaver = (() => {
  // ready(): true only when the current annotations may be saved without asking the user.
  // save(): performs the save; failures go to onError and are not retried until content changes.
  function create({ready, save, onError = () => {}, delay = 1500, timers = globalThis}) {
    let timer = null, scheduledKey = null;
    function cancel() {
      if (timer !== null) timers.clearTimeout(timer);
      timer = null;
    }
    // key identifies the content; repeated calls with the same content keep the original deadline,
    // so hovering or zooming does not postpone a save, while each new edit restarts the delay.
    function schedule(key) {
      if (!ready()) { cancel(); scheduledKey = null; return false; }
      if (timer !== null && key === scheduledKey) return true;
      cancel();
      scheduledKey = key;
      timer = timers.setTimeout(() => { timer = null; flush(); }, delay);
      return true;
    }
    async function flush() {
      cancel();
      scheduledKey = null;
      if (!ready()) return false;
      try { return !!await save(); } catch (error) { onError(error); return false; }
    }
    return {schedule, flush, cancel, get pending() { return timer !== null; }};
  }
  return {create};
})();
if (typeof module !== "undefined") module.exports = labelAutoSaver;
