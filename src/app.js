function fitHeading() {
  const heading = document.querySelector('h1');
  const prompt = heading.querySelector('.prompt');
  const name = document.getElementById('site-name');
  const fullName = name.textContent;

  // Measure the whole line, including the dollar sign and blinking cursor.
  new ResizeObserver(() => {
    name.textContent = fullName;
    if (prompt.getBoundingClientRect().width > heading.getBoundingClientRect().width) {
      name.textContent = 'wifimb';
    }
  }).observe(heading);
}

function start() {
  fitHeading();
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
