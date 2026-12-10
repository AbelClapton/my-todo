import base from './playwright.config';

export default {
  ...base,
  use: { ...base.use, baseURL: 'http://localhost:3002' },
  webServer: {
    command: 'pnpm preview --port 3002 --strictPort',
    url: 'http://localhost:3002',
    reuseExistingServer: true,
    timeout: 120_000,
  },
};
