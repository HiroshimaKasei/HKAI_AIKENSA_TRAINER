/* Debounced auto-save for the annotation editor. labeling.js decides when saving is allowed. */
var labelAutoSaver = (() => {
  // ready(): true only when the current annotations may be saved without asking the user.
  // save(): saves a copy of the current annotations, so editing goes on meanwhile; failures go to onError and are
  // not retried until content changes. onChange(): a save has started or ended.
  function create({ready, save, onError = () => {}, onChange = () => {}, delay = 1500, timers = globalThis}) {
    let timer = null, scheduledKey = null, running = null;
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
    // One save at a time: a second one would send the revision from before the first and be refused.
    async function flush() {
      cancel();
      scheduledKey = null;
      while (running) await running;
      if (!ready()) return false;
      running = Promise.resolve().then(save).then(Boolean, error => { onError(error); return false; })
        .finally(() => { running = null; onChange(); });
      onChange();
      return running;
    }
    return {schedule, flush, cancel, get pending() { return timer !== null; }, get running() { return running; }};
  }
  return {create};
})();
if (typeof module !== "undefined") module.exports = labelAutoSaver;
