import { createSahulatBackend, attachBackendErrorHandlers } from '../backend/index.js';

const { app } = createSahulatBackend();
attachBackendErrorHandlers(app);

export default app;