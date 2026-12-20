function start() {
  let model;
  try {
    model = createFitModel(roomConfig);
  } catch (error) {
    document.getElementById('result').textContent = 'Check room.config.js. ' + error.message;
    document.querySelectorAll('input, button').forEach(control => control.disabled = true);
    return;
  }
  const frontView = createFrontView(model.room);
  bindFit(model, frontView.render);
  document.getElementById('size').addEventListener('reset', frontView.reset);
}

start();
