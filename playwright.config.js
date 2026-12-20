const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  webServer: [
    {
      command: 'npm run dev -- --bypass-lock --port 5187 --strictPort --base /bathroom-closet-checker/',
      url: 'http://127.0.0.1:5187/bathroom-closet-checker/'
    },
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4187 --strictPort',
      url: 'http://127.0.0.1:4187/'
    }
  ]
});
