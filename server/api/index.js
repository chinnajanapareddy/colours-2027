import { createApp } from "../dist/app.js";

// Reuse the Express instance across warm Vercel Function invocations.
const app = createApp();

export default app;
