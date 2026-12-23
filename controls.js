// After a mouse or touch press, give the keyboard back to the game. Without this, a clicked
// button or changed menu keeps focus and the game ignores arrow and letter keys.
// Keyboard and screen-reader activation (detail 0) keeps its focus.
addEventListener('click', e => {
  const button = e.target.closest?.('button');
  if (e.detail > 0 && button && document.activeElement === button) button.blur();
});
addEventListener('change', e => {
  if (e.target.matches?.('select') && document.activeElement === e.target) e.target.blur();
});
